import React, { useMemo, useState } from 'react';
import { Copy, MapPin, Search, Trash2, Wrench } from 'lucide-react';
import { CATEGORY_LABELS, formatCapacity } from '../data/catalog';
import {
  EquipmentCategory,
  EquipmentScheduleRow,
  ScheduleStatus,
  VerificationSummary,
  VrfProject,
} from '../types/vrf';

interface EquipmentScheduleTableProps {
  project: VrfProject;
  summary: VerificationSummary;
  selectedSystemId: string;
  onLocateRecord: (recordId: string, systemId: string) => void;
  onCopyEquipment: (recordId: string) => void;
  onDeleteEquipment: (recordId: string) => void;
  onFixRow: (row: EquipmentScheduleRow) => void;
  onUpdateRowLocation: (recordIds: string[], floor: string, room: string) => void;
}

const STATUS_FILTERS: ('ALL' | ScheduleStatus)[] = [
  'ALL',
  'MATCH',
  'MISSING',
  'EXTRA',
  'UNCONNECTED',
  'DUPLICATE',
  'NOT VERIFIED',
];

export const EquipmentScheduleTable: React.FC<EquipmentScheduleTableProps> = ({
  project,
  summary,
  selectedSystemId,
  onLocateRecord,
  onCopyEquipment,
  onDeleteEquipment,
  onFixRow,
  onUpdateRowLocation,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ScheduleStatus>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | EquipmentCategory>('ALL');
  const [editingRoomKey, setEditingRoomKey] = useState<string | null>(null);
  const [editFloor, setEditFloor] = useState('');
  const [editRoom, setEditRoom] = useState('');

  const filteredRows = useMemo(() => {
    return summary.scheduleRows.filter((row) => {
      if (selectedSystemId !== 'ALL' && row.systemId !== selectedSystemId) return false;
      if (statusFilter !== 'ALL' && row.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && row.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${row.modelNumber} ${row.type} ${row.floor} ${row.room} ${CATEGORY_LABELS[row.category]}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [summary.scheduleRows, selectedSystemId, statusFilter, categoryFilter, search]);

  const statusTextStyle = (status: ScheduleStatus) => {
    switch (status) {
      case 'MATCH':
        return 'text-emerald-700 font-semibold';
      case 'MISSING':
      case 'DUPLICATE':
      case 'UNCONNECTED':
        return 'text-red-700 font-semibold';
      case 'EXTRA':
      case 'NOT VERIFIED':
        return 'text-amber-700 font-semibold';
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search model, type, floor, room..."
              className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-md w-60 focus:outline-none focus:border-[#0052A5]"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | EquipmentCategory)}
            className="text-xs border border-slate-200 rounded-md px-2.5 py-1.5 bg-white text-slate-700"
            aria-label="Filter by category"
          >
            <option value="ALL">All Categories</option>
            <option value="INDOOR_UNIT">Indoor Units</option>
            <option value="OUTDOOR_UNIT">Outdoor Units</option>
            <option value="REFRIGERANT_ACCESSORY">Refrigerant Accessories</option>
            <option value="OTHER_EQUIPMENT">Other Equipment</option>
          </select>
        </div>

        {/* Segmented Status Filter */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* 12-Column Automatic Equipment Schedule Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Automatic Equipment Schedule (12-Column Engineering BOM)
            </h2>
            <p className="text-xs text-slate-500">
              Automatically updates when equipment is added, deleted, copied, or moved between systems.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-600 tabular-nums">
            {filteredRows.length} line item(s)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">1. S.No</th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">2. Category</th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">3. Equipment Type</th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">4. Model Number</th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                  5. Capacity ({project.uom.capacity})
                </th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">6. Floor</th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">7. Room</th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">8. System</th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">9. Req Qty</th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">10. Sel Qty</th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">11. Ver Qty</th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">12. Status</th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-10 text-center text-slate-500">
                    No equipment schedule rows match the active filter.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const isEditing = editingRoomKey === row.rowKey;
                  return (
                    <tr
                      key={row.rowKey}
                      className={`hover:bg-slate-50/80 ${
                        row.status !== 'MATCH' ? 'bg-amber-50/25' : ''
                      }`}
                    >
                      <td className="py-2.5 px-3 font-mono text-slate-500">{row.serialNumber}</td>
                      <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                        {CATEGORY_LABELS[row.category]}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">{row.type}</td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {row.modelNumber}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-800 whitespace-nowrap">
                        {formatCapacity(row.capacityKw, project.uom.capacity)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editFloor}
                            onChange={(e) => setEditFloor(e.target.value)}
                            className="border border-slate-300 rounded px-1.5 py-0.5 text-xs w-20"
                          />
                        ) : (
                          row.floor
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                        {isEditing ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={editRoom}
                              onChange={(e) => setEditRoom(e.target.value)}
                              className="border border-slate-300 rounded px-1.5 py-0.5 text-xs w-24"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateRowLocation(row.linkedRecordIds, editFloor, editRoom);
                                setEditingRoomKey(null);
                              }}
                              className="px-1.5 py-0.5 bg-[#0052A5] text-white rounded text-[10px]"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRoomKey(row.rowKey);
                              setEditFloor(row.floor === 'Unassigned' ? 'Floor 3' : row.floor);
                              setEditRoom(row.room === 'Unassigned' ? '' : row.room);
                            }}
                            className="hover:underline text-left"
                            title="Click to edit Floor/Room"
                          >
                            {row.room}
                          </button>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                        System {row.systemNumber}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">{row.requiredQty}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{row.selectedQty}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900">
                        {row.verifiedQty}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap" title={row.statusReason}>
                        <span className={statusTextStyle(row.status)}>{row.status}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {row.status !== 'MATCH' && (
                            <button
                              type="button"
                              onClick={() => onFixRow(row)}
                              className="p-1 text-[#0052A5] hover:bg-blue-50 rounded"
                              title={`Fix ${row.status}: ${row.statusReason}`}
                            >
                              <Wrench className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {row.linkedRecordIds[0] && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  onLocateRecord(row.linkedRecordIds[0], row.systemId)
                                }
                                className="p-1 text-slate-600 hover:bg-slate-100 rounded"
                                title="Locate in Drawing"
                              >
                                <MapPin className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onCopyEquipment(row.linkedRecordIds[0])}
                                className="p-1 text-slate-600 hover:bg-slate-100 rounded"
                                title="Copy Equipment (New Unique ID)"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteEquipment(row.linkedRecordIds[0])}
                                className="p-1 text-red-600 hover:bg-red-50 rounded"
                                title="Delete Record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
