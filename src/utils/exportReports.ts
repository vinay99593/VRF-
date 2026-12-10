import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { CATEGORY_LABELS, formatCapacity } from '../data/catalog';
import { VerificationSummary, VrfProject } from '../types/vrf';

function safeFileName(project: VrfProject): string {
  return (project.details.projectName || 'vrf_project')
    .replace(/[^a-z0-9]+/gi, '_')
    .toLowerCase();
}

function triggerDownload(blob: Blob, fileName: string): number {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return blob.size;
}

export function exportProjectJsonBackup(project: VrfProject): { fileName: string; byteSize: number } {
  const json = JSON.stringify(project, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const fileName = `${safeFileName(project)}_backup.json`;
  const byteSize = triggerDownload(blob, fileName);
  return { fileName, byteSize };
}

export function buildSldSvgString(project: VrfProject, systemId?: string): string {
  const targetSysId = systemId && systemId !== 'ALL' ? systemId : project.systems[0]?.id || 'SYS-1';
  const sys = project.systems.find((s) => s.id === targetSysId) || project.systems[0];
  const items = project.equipment.filter((e) => e.inSld && (systemId === 'ALL' || e.systemId === targetSysId));
  const pipes = project.pipes.filter((p) => systemId === 'ALL' || p.systemId === targetSysId);

  const dims =
    project.drawingSettings.sheetSize === 'A2'
      ? { w: 1680, h: 1188 }
      : project.drawingSettings.sheetSize === 'A4'
      ? { w: 1122, h: 794 }
      : { w: 1400, h: 990 };

  const width = project.drawingSettings.orientation === 'portrait' ? dims.h : dims.w;
  const height = project.drawingSettings.orientation === 'portrait' ? dims.w : dims.h;

  const esc = (s: string) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const pipeSvg = pipes
    .map((pipe) => {
      const from = items.find((i) => i.equipmentId === pipe.fromEquipmentId && i.systemId === pipe.systemId);
      const to = items.find((i) => i.equipmentId === pipe.toEquipmentId && i.systemId === pipe.systemId);
      if (!from || !to) return '';
      const x1 = from.sldX + 60;
      const y1 = from.sldY + 85;
      const x2 = to.sldX + 60;
      const y2 = to.sldY + 85;
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const color = pipe.pipeType === 'Oil Equalising' ? '#D97706' : '#0052A5';
      const elb = pipe.elbowCount ? ` ${pipe.elbowCount}E` : '';
      const dir = pipe.branchDirection ? ` ${pipe.branchDirection === 'Right' ? 'R' : 'L'}` : '';
      const label = `ø${pipe.diameterMm}/${pipe.gasDiameterMm} ${pipe.lengthM}m${elb}${dir}`;
      return `<path d="M ${x1} ${y1} L ${mx} ${y1} L ${mx} ${y2} L ${x2} ${y2}" fill="none" stroke="${color}" stroke-width="2" />
      <rect x="${mx - 50}" y="${my - 8}" width="100" height="14" fill="#ffffff" stroke="#cbd5e1" rx="2"/>
      <text x="${mx}" y="${my + 2}" font-family="monospace" font-size="8.5" text-anchor="middle" fill="#0f172a">${esc(label)}</text>`;
    })
    .join('\n');

  const nodesSvg = items
    .map((item) => {
      const x = item.sldX;
      const y = item.sldY + 60;
      const fill = item.category === 'OUTDOOR_UNIT' ? '#EFF6FF' : '#FFFFFF';
      const cap =
        item.capacityKw > 0
          ? formatCapacity(item.capacityKw, project.uom.capacity)
          : item.type;
      return `<g transform="translate(${x}, ${y})">
        <rect width="120" height="50" rx="3" fill="${fill}" stroke="#0B2C52" stroke-width="1.5"/>
        <text x="8" y="15" font-family="monospace" font-size="10" font-weight="bold" fill="#0f172a">${esc(item.equipmentId)}</text>
        <text x="8" y="29" font-family="sans-serif" font-size="10" fill="#1e293b">${esc(item.modelNumber)}</text>
        <text x="8" y="42" font-family="sans-serif" font-size="9" fill="#475569">${esc(cap)}</text>
      </g>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="100%" height="100%" fill="#ffffff"/>
  <rect x="20" y="20" width="${width - 40}" height="${height - 40}" fill="none" stroke="#0B2C52" stroke-width="2"/>
  <rect x="20" y="20" width="${width - 40}" height="46" fill="#0B2C52"/>
  <text x="36" y="48" font-family="sans-serif" font-size="15" font-weight="bold" fill="#ffffff">BLUE STAR VRF VS — REFRIGERANT PIPING DIAGRAM (${esc(project.drawingSettings.sheetSize)} ${esc(project.drawingSettings.orientation.toUpperCase())})</text>
  ${pipeSvg}
  ${nodesSvg}
  <rect x="20" y="${height - 76}" width="${width - 40}" height="56" fill="#f8fafc" stroke="#0B2C52" stroke-width="1.5"/>
  <text x="34" y="${height - 52}" font-family="sans-serif" font-size="11" font-weight="bold" fill="#0f172a">Project: ${esc(project.details.projectName)} | Discharge: ${esc(project.details.dischargeType)} | City: ${esc(project.details.customer.city || project.details.bsl.city)}</text>
  <text x="34" y="${height - 34}" font-family="sans-serif" font-size="10" fill="#334155">System ${sys?.systemNumber ?? 1} (${esc(sys?.systemMode ?? 'Cooling Only')}) | Date: ${esc(project.details.date)} | Engineer: ${esc(project.details.bsl.engineerName)}</text>
  <text x="${width - 34}" y="${height - 42}" font-family="sans-serif" font-size="10" text-anchor="end" fill="#475569">Notes: ${esc(project.details.designCondition.refrigerantType)} | Copper Piping Type L/ACR</text>
</svg>`;
}

export function exportDrawingSvg(project: VrfProject, systemId?: string): { fileName: string; byteSize: number } {
  const svg = buildSldSvgString(project, systemId);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const fileName = `${safeFileName(project)}_sld_diagram.svg`;
  const byteSize = triggerDownload(blob, fileName);
  return { fileName, byteSize };
}

export async function exportDrawingPng(project: VrfProject, systemId?: string): Promise<{ fileName: string; byteSize: number }> {
  const svg = buildSldSvgString(project, systemId);
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
    }
    const pngBlob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b || new Blob()), 'image/png')
    );
    const fileName = `${safeFileName(project)}_sld_diagram.png`;
    const byteSize = triggerDownload(pngBlob, fileName);
    return { fileName, byteSize };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Generates an AutoCAD-compatible ASCII DXF R12 drawing file preserving layers,
 * equipment symbols, pipe polylines/waypoints, dimensions, and annotations.
 */
export function exportDrawingDxf(project: VrfProject, systemId?: string): { fileName: string; byteSize: number } {
  const items = project.equipment.filter(
    (e) => e.inSld && (!systemId || systemId === 'ALL' || e.systemId === systemId)
  );
  const pipes = project.pipes.filter(
    (p) => !systemId || systemId === 'ALL' || p.systemId === systemId
  );
  const annotations = project.annotations.filter(
    (a) => !systemId || systemId === 'ALL' || a.systemId === systemId
  );

  const lines: string[] = [
    '0', 'SECTION',
    '2', 'HEADER',
    '9', '$ACADVER', '1', 'AC1009',
    '0', 'ENDSEC',
    '0', 'SECTION',
    '2', 'TABLES',
    '0', 'TABLE', '2', 'LAYER', '70', '8',
    '0', 'LAYER', '2', 'VRF_BORDER', '70', '0', '62', '7', '6', 'CONTINUOUS',
    '0', 'LAYER', '2', 'VRF_ODU', '70', '0', '62', '5', '6', 'CONTINUOUS',
    '0', 'LAYER', '2', 'VRF_IDU', '70', '0', '62', '3', '6', 'CONTINUOUS',
    '0', 'LAYER', '2', 'VRF_REFNET', '70', '0', '62', '2', '6', 'CONTINUOUS',
    '0', 'LAYER', '2', 'VRF_PIPES_LIQ', '70', '0', '62', '5', '6', 'CONTINUOUS',
    '0', 'LAYER', '2', 'VRF_PIPES_GAS', '70', '0', '62', '4', '6', 'CONTINUOUS',
    '0', 'LAYER', '2', 'VRF_DIMENSIONS', '70', '0', '62', '1', '6', 'CONTINUOUS',
    '0', 'LAYER', '2', 'VRF_TEXT', '70', '0', '62', '7', '6', 'CONTINUOUS',
    '0', 'ENDTAB',
    '0', 'ENDSEC',
    '0', 'SECTION',
    '2', 'ENTITIES',
  ];

  const addLine = (layer: string, x1: number, y1: number, x2: number, y2: number) => {
    lines.push('0', 'LINE', '8', layer, '10', String(x1), '20', String(-y1), '11', String(x2), '21', String(-y2));
  };
  const addCircle = (layer: string, cx: number, cy: number, r: number) => {
    lines.push('0', 'CIRCLE', '8', layer, '10', String(cx), '20', String(-cy), '40', String(r));
  };
  const addRect = (layer: string, x: number, y: number, w: number, h: number) => {
    addLine(layer, x, y, x + w, y);
    addLine(layer, x + w, y, x + w, y + h);
    addLine(layer, x + w, y + h, x, y + h);
    addLine(layer, x, y + h, x, y);
  };
  const addText = (layer: string, x: number, y: number, h: number, text: string) => {
    lines.push('0', 'TEXT', '8', layer, '10', String(x), '20', String(-y), '40', String(h), '1', text);
  };

  // Drawing sheet frame & title block
  addRect('VRF_BORDER', 0, 0, 1400, 750);
  addRect('VRF_BORDER', 0, 690, 1400, 60);
  addText('VRF_TEXT', 20, 715, 10, `BLUE STAR VRF VS - ${project.details.projectName} (${project.details.date})`);
  addText('VRF_TEXT', 20, 735, 8, `Customer: ${project.details.customer.name || '-'} | Engineer: ${project.details.bsl.engineerName || '-'}`);

  for (const item of items) {
    const x = item.sldX;
    const y = item.sldY;
    const w = 124;
    const ht = 54;
    const layer =
      item.category === 'OUTDOOR_UNIT'
        ? 'VRF_ODU'
        : item.category === 'REFRIGERANT_ACCESSORY'
        ? 'VRF_REFNET'
        : 'VRF_IDU';

    addRect(layer, x, y, w, ht);
    if (item.category === 'OUTDOOR_UNIT') {
      addCircle(layer, x + 22, y + 22, 10);
      addCircle(layer, x + 46, y + 22, 8);
    } else if (item.category === 'REFRIGERANT_ACCESSORY') {
      addLine(layer, x + 10, y + 27, x + 40, y + 27);
      addLine(layer, x + 40, y + 27, x + 65, y + 12);
      addLine(layer, x + 40, y + 27, x + 65, y + 42);
    } else if (item.category === 'INDOOR_UNIT') {
      addLine(layer, x + 6, y + 6, x + 28, y + 28);
      addLine(layer, x + 28, y + 6, x + 6, y + 28);
    }
    addText('VRF_TEXT', x + 6, y + 18, 7, `${item.equipmentId}`);
    addText('VRF_TEXT', x + 6, y + 32, 6, `${item.modelNumber}`);
    addText('VRF_TEXT', x + 6, y + 46, 5.5, `${item.floor} / ${item.room}`);
  }

  for (const pipe of pipes) {
    const from = items.find((i) => i.equipmentId === pipe.fromEquipmentId && i.systemId === pipe.systemId);
    const to = items.find((i) => i.equipmentId === pipe.toEquipmentId && i.systemId === pipe.systemId);
    if (!from || !to) continue;
    const x1 = from.sldX + 62;
    const y1 = from.sldY + 27;
    const x2 = to.sldX + 62;
    const y2 = to.sldY + 27;
    const pts =
      pipe.waypoints.length > 0
        ? [{ x: x1, y: y1 }, ...pipe.waypoints, { x: x2, y: y2 }]
        : [
            { x: x1, y: y1 },
            { x: (x1 + x2) / 2, y: y1 },
            { x: (x1 + x2) / 2, y: y2 },
            { x: x2, y: y2 },
          ];
    for (let i = 1; i < pts.length; i += 1) {
      addLine('VRF_PIPES_LIQ', pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
      if (pipe.pipeType !== 'Oil Equalising' && pipe.gasDiameterMm > 0) {
        addLine('VRF_PIPES_GAS', pts[i - 1].x + 4, pts[i - 1].y + 4, pts[i].x + 4, pts[i].y + 4);
      }
    }
    const mid = pts[Math.floor(pts.length / 2)];
    addText('VRF_TEXT', mid.x + 5, mid.y - 4, 6.5, `${pipe.diameterMm}/${pipe.gasDiameterMm}mm ${pipe.lengthM}m`);
  }

  for (const ann of annotations) {
    if (ann.kind === 'dimension' && ann.x2 !== undefined && ann.y2 !== undefined) {
      addLine('VRF_DIMENSIONS', ann.x, ann.y, ann.x2, ann.y2);
      addCircle('VRF_DIMENSIONS', ann.x, ann.y, 3);
      addCircle('VRF_DIMENSIONS', ann.x2, ann.y2, 3);
      addText('VRF_DIMENSIONS', (ann.x + ann.x2) / 2, (ann.y + ann.y2) / 2 - 5, 7, ann.text);
    } else {
      addText('VRF_TEXT', ann.x, ann.y, 8, ann.text);
    }
  }

  lines.push('0', 'ENDSEC', '0', 'EOF');

  const blob = new Blob([lines.join('\n')], { type: 'application/dxf' });
  const fileName = `${safeFileName(project)}_sld.dxf`;
  const byteSize = triggerDownload(blob, fileName);
  return { fileName, byteSize };
}

export function exportEquipmentExcel(
  project: VrfProject,
  summary: VerificationSummary
): { fileName: string; byteSize: number } {
  const wb = XLSX.utils.book_new();
  const unit = project.uom.capacity;

  const systemCols = project.systems.map((s) => `System ${s.systemNumber}`);
  const procHeader = ['Equipment Category', 'Equipment Type', 'Model Number', ...systemCols, 'Total Quantity'];
  const procBody = summary.modelBreakdown.map((m) => [
    CATEGORY_LABELS[m.category],
    m.type,
    m.modelNumber,
    ...project.systems.map((s) => m.bySystem[s.id] || 0),
    m.count,
  ]);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([procHeader, ...procBody]), 'Equipment Procurement');

  const scheduleHeader = [
    'Serial Number',
    'Equipment Category',
    'Equipment Type',
    'Model Number',
    `Capacity (${unit})`,
    'Floor',
    'Room',
    'System Number',
    'Required Quantity',
    'Selected Quantity',
    'Verified Quantity',
    'Status',
  ];
  const scheduleBody = summary.scheduleRows.map((r) => [
    r.serialNumber,
    CATEGORY_LABELS[r.category],
    r.type,
    r.modelNumber,
    formatCapacity(r.capacityKw, unit),
    r.floor,
    r.room,
    `System ${r.systemNumber}`,
    r.requiredQty,
    r.selectedQty,
    r.verifiedQty,
    r.status,
  ]);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([scheduleHeader, ...scheduleBody]), 'Equipment Schedule');

  const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const fileName = `${safeFileName(project)}_equipment_schedule.xlsx`;
  const byteSize = triggerDownload(blob, fileName);
  return { fileName, byteSize };
}

export function exportPipeExcel(project: VrfProject): { fileName: string; byteSize: number } {
  const wb = XLSX.utils.book_new();
  const wastagePct = project.drawingSettings.pipeWastagePct || 0;
  const factor = 1 + wastagePct / 100;

  const header = [
    'System',
    'Pipe Diameter (mm)',
    'Liquid Pipe (m)',
    'Gas Pipe (m)',
    'Net Total (m)',
    `Wastage (${wastagePct}%)`,
    'Total Procurement (m)',
  ];
  const rows: (string | number)[][] = [];
  for (const sys of project.systems) {
    for (const p of sys.pipeSizes) {
      if (p.lengthM <= 0 && p.liquidLengthM <= 0 && p.gasLengthM <= 0) continue;
      const waste = Number((p.lengthM * (wastagePct / 100)).toFixed(2));
      rows.push([
        `System ${sys.systemNumber}`,
        p.diameterMm,
        p.liquidLengthM.toFixed(2),
        p.gasLengthM.toFixed(2),
        p.lengthM.toFixed(2),
        waste.toFixed(2),
        (p.lengthM * factor).toFixed(2),
      ]);
    }
  }
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...rows]), 'Pipe Procurement');

  const segHeader = [
    'System',
    'Pipe ID',
    'Type',
    'From',
    'To',
    'Liquid Dia (mm)',
    'Gas Dia (mm)',
    'Length (m)',
    'Elbows (Pcs)',
    'Branch Direction',
    'Elevation (m)',
    'Insulation',
  ];
  const segRows = project.pipes.map((p) => [
    p.systemId,
    p.pipeId,
    p.pipeType,
    p.fromEquipmentId,
    p.toEquipmentId,
    p.diameterMm,
    p.gasDiameterMm,
    p.lengthM,
    p.elbowCount ?? 0,
    p.branchDirection || 'Right',
    p.elevationM,
    p.insulationSpec,
  ]);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([segHeader, ...segRows]), 'Pipe Segments');

  const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const fileName = `${safeFileName(project)}_pipe_procurement.xlsx`;
  const byteSize = triggerDownload(blob, fileName);
  return { fileName, byteSize };
}

export function exportProjectToPdf(
  project: VrfProject,
  summary: VerificationSummary,
  singleSection?:
    | 'head'
    | 'equipments'
    | 'pipes'
    | 'pipe_calc'
    | 'limits'
    | 'schedule'
    | 'capacity'
    | 'verification'
): { fileName: string; byteSize: number } {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const unit = project.uom.capacity;
  const wastagePct = project.drawingSettings.pipeWastagePct || 0;

  const drawHeader = (title: string) => {
    doc.setFillColor(11, 44, 82);
    doc.rect(36, 28, 770, 34, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(12);
    doc.text(title, 48, 49);
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9);
    doc.text(`Project: ${project.details.projectName} (${project.details.projectNumber || 'N/A'})`, 36, 78);
    doc.text(`Customer: ${project.details.customer.name || '—'}  |  Dealer: ${project.details.dealer.name || '—'}`, 36, 91);
    doc.text(`Engineer: ${project.details.bsl.engineerName || '—'}  |  Date: ${project.details.date}  |  Compliance: ${summary.overallCompliance}`, 450, 78);
  };

  const includeAll = !singleSection;
  let firstPageUsed = false;
  const ensurePage = (title: string) => {
    if (firstPageUsed) doc.addPage('a4', 'landscape');
    firstPageUsed = true;
    drawHeader(title);
  };

  if (includeAll || singleSection === 'head') {
    ensurePage('VRF VS — Head Page & Final Project Summary');
    autoTable(doc, {
      startY: 108,
      head: [['Required', 'Selected', 'Placed', 'Connected', 'Verified', 'Missing', 'Extra', 'Duplicates', 'Qty Match', 'Eng. Accuracy']],
      body: [[
        summary.totalRequiredQty,
        summary.totalSelectedQty,
        summary.totalPlacedQty,
        summary.totalConnectedQty,
        summary.totalVerifiedQty,
        summary.missingCount,
        summary.extraCount,
        summary.duplicateIdCount,
        `${summary.quantityAccuracyPct.toFixed(1)}%`,
        `${summary.engineeringAccuracyPct.toFixed(1)}% (${summary.overallCompliance})`,
      ]],
      styles: { fontSize: 8.5, cellPadding: 5 },
      headStyles: { fillColor: [11, 44, 82] },
    });
  }

  if (includeAll || singleSection === 'equipments') {
    ensurePage('Procurement List — Equipment & Refnets');
    autoTable(doc, {
      startY: 108,
      head: [['Category', 'Type', 'Model Number', ...project.systems.map((s) => `System ${s.systemNumber}`), 'Total']],
      body: summary.modelBreakdown.map((m) => [
        CATEGORY_LABELS[m.category],
        m.type,
        m.modelNumber,
        ...project.systems.map((s) => m.bySystem[s.id] || 0),
        m.count,
      ]),
      styles: { fontSize: 8.5, cellPadding: 4 },
      headStyles: { fillColor: [0, 82, 165] },
    });
  }

  if (includeAll || singleSection === 'pipes' || singleSection === 'pipe_calc') {
    ensurePage(`Refrigerant Pipe Calculation & Procurement (Wastage: ${wastagePct}%)`);
    const pipeBody: (string | number)[][] = [];
    for (const sys of project.systems) {
      for (const p of sys.pipeSizes) {
        if (p.lengthM <= 0 && !includeAll) continue;
        pipeBody.push([
          `System ${sys.systemNumber}`,
          p.diameterMm,
          p.liquidLengthM.toFixed(2),
          p.gasLengthM.toFixed(2),
          p.lengthM.toFixed(2),
          (p.lengthM * (1 + wastagePct / 100)).toFixed(2),
        ]);
      }
    }
    autoTable(doc, {
      startY: 108,
      head: [['System', 'Pipe Dia (mm)', 'Liquid (m)', 'Gas (m)', 'Net Qty (m)', `With ${wastagePct}% Wastage (m)`]],
      body: pipeBody,
      styles: { fontSize: 8.5, cellPadding: 4 },
      headStyles: { fillColor: [0, 82, 165] },
    });
  }

  if (includeAll || singleSection === 'limits') {
    ensurePage('Piping Limits Report');
    const limRows: (string | number)[][] = [];
    for (const sys of project.systems) {
      const a = sys.pipingActuals;
      const l = sys.pipingLimits;
      const checks: [string, number, number, number][] = [
        ['Elevation ODU-IDU', l.elevationOduHigherMaxM, 50, a.elevationOduToIduM],
        ['Elevation Between IDUs', l.elevationBetweenIdusMaxM, 15, a.elevationBetweenIdusM],
        ['Most Largest Piping Length', l.mostLargestPipingMaxM, l.mostLargestPipingMaxM, a.mostLargestPipingM],
        ['Farthest Length ODU-IDU', l.farthestOduToIduMaxM, l.farthestOduToIduMaxM, a.farthestOduToIduM],
        ['Delta L (1st Branch to IDUs)', l.deltaLMaxM, l.deltaLMaxM, a.deltaLM],
        ['Each IDU Piping', l.eachIduPipingMaxM, l.eachIduPipingMaxM, a.eachIduPipingM],
        ['Total Piping Length', l.totalPipingMaxM, l.totalPipingMaxM, a.totalPipingM],
      ];
      for (const [label, coolLim, heatLim, act] of checks) {
        const activeLim = sys.systemMode === 'Heat Pump' ? heatLim : coolLim;
        limRows.push([`Sys ${sys.systemNumber}`, label, `${coolLim} m`, `${heatLim} m`, `${act.toFixed(2)} m`, act <= activeLim ? 'PASS' : 'FAIL']);
      }
    }
    autoTable(doc, {
      startY: 108,
      head: [['System', 'Item', 'Cooling Limit', 'Heat Pump Limit', 'Actual Length', 'Status']],
      body: limRows,
      styles: { fontSize: 8.5, cellPadding: 4 },
      headStyles: { fillColor: [11, 44, 82] },
    });
  }

  if (includeAll || singleSection === 'schedule') {
    ensurePage('Automatic 12-Column Equipment Schedule');
    autoTable(doc, {
      startY: 108,
      head: [['S.No', 'Category', 'Type', 'Model', `Cap (${unit})`, 'Floor', 'Room', 'Sys', 'Req', 'Sel', 'Ver', 'Status']],
      body: summary.scheduleRows.map((r) => [
        r.serialNumber,
        CATEGORY_LABELS[r.category],
        r.type,
        r.modelNumber,
        formatCapacity(r.capacityKw, unit),
        r.floor,
        r.room,
        `S${r.systemNumber}`,
        r.requiredQty,
        r.selectedQty,
        r.verifiedQty,
        r.status,
      ]),
      styles: { fontSize: 7.5, cellPadding: 4 },
      headStyles: { fillColor: [0, 82, 165] },
    });
  }

  if (includeAll || singleSection === 'capacity') {
    ensurePage('Capacity & Diversity Report');
    autoTable(doc, {
      startY: 108,
      head: [['System', 'IDUs', 'ODUs', 'ODU HP', `IDU Cap (${unit})`, `ODU Cap (${unit})`, 'Diversity', 'Limits', 'Status']],
      body: summary.systemCapacities.map((sc) => [
        `System ${sc.systemNumber} (${sc.systemName})`,
        sc.indoorCount,
        sc.outdoorCount,
        `${sc.totalOutdoorHp} HP`,
        formatCapacity(sc.totalIndoorCapacityKw, unit),
        formatCapacity(sc.totalOutdoorCapacityKw, unit),
        `${sc.connectedRatioPct.toFixed(1)}%`,
        `${sc.diversityMinPct}%–${sc.diversityMaxPct}%`,
        sc.capacityStatus,
      ]),
      styles: { fontSize: 8.5, cellPadding: 4 },
      headStyles: { fillColor: [11, 44, 82] },
    });
  }

  if (includeAll || singleSection === 'verification') {
    ensurePage('9-Point Engineering Verification Report');
    autoTable(doc, {
      startY: 108,
      head: [['Verification Check', 'Status', 'Summary', 'Details']],
      body: summary.engineeringChecks.map((c) => [c.title, c.status, c.summary, c.details]),
      styles: { fontSize: 8.5, cellPadding: 5 },
      headStyles: { fillColor: [0, 82, 165] },
    });
  }

  const suffix = singleSection ? `_${singleSection}_report.pdf` : '_complete_report.pdf';
  const fileName = `${safeFileName(project)}${suffix}`;
  const blob = doc.output('blob');
  const byteSize = triggerDownload(blob, fileName);
  return { fileName, byteSize };
}
