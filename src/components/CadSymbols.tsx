import React from 'react';

export interface ToolbarSymbolItem {
  id: string;
  label: string;
  shortLabel: string;
  category: 'OUTDOOR_UNIT' | 'REFRIGERANT_ACCESSORY' | 'PIPE' | 'INDOOR_UNIT' | 'OTHER_EQUIPMENT';
  typeName: string;
  defaultModel: string;
}

export const CAD_TOOLBAR_ITEMS: ToolbarSymbolItem[] = [
  { id: 'odu', label: 'Change / Place Outdoor Unit (ODU)', shortLabel: 'Change ODU', category: 'OUTDOOR_UNIT', typeName: 'Individual Outdoor Unit', defaultModel: 'IVRFB-20 TCN' },
  { id: 'refnet', label: 'Branch Joint / Refnet', shortLabel: 'Refnet', category: 'REFRIGERANT_ACCESSORY', typeName: 'Y Branch', defaultModel: 'B BVRJ-8-19-I' },
  { id: 'pipe', label: 'Refrigerant Line (Manual Pipe)', shortLabel: 'Line', category: 'PIPE', typeName: 'Liquid', defaultModel: 'PIPE' },
  { id: 'highwall', label: 'High Wall Indoor Unit', shortLabel: 'High Wall', category: 'INDOOR_UNIT', typeName: 'High Wall', defaultModel: 'VHW 12B' },
  { id: 'flceil', label: 'Floor/Ceiling Indoor Unit', shortLabel: 'Fl/Ceil', category: 'INDOOR_UNIT', typeName: 'Floor/Ceiling', defaultModel: 'VFC-24' },
  { id: 'vertical', label: 'Verticool / Vertical Indoor Unit', shortLabel: 'Verticool', category: 'INDOOR_UNIT', typeName: 'Vertical', defaultModel: 'VFS-48' },
  { id: '1way', label: '1-Way Cassette', shortLabel: '1-Way', category: 'INDOOR_UNIT', typeName: '1-Way Cassette', defaultModel: 'V1W-12' },
  { id: '2way', label: '2-Way Cassette', shortLabel: '2-Way', category: 'INDOOR_UNIT', typeName: '2-Way Cassette', defaultModel: 'V2W-18' },
  { id: 'compact', label: 'Compact Indoor Unit', shortLabel: 'Compact', category: 'INDOOR_UNIT', typeName: 'Compact', defaultModel: 'VCC08' },
  { id: '4way', label: '4-Way Cassette', shortLabel: '4-Way', category: 'INDOOR_UNIT', typeName: '4-Way Cassette', defaultModel: 'VLC18' },
  { id: 'concealed', label: 'Concealed Ductable', shortLabel: 'Concealed', category: 'INDOOR_UNIT', typeName: 'Concealed Ductable', defaultModel: 'DCD36' },
  { id: 'ductable', label: 'Ductable Indoor Unit', shortLabel: 'Ductable', category: 'INDOOR_UNIT', typeName: 'Ductable', defaultModel: 'DSD48' },
  { id: 'dfm', label: 'Ducted Floor Mounted (DFM)', shortLabel: 'DFM', category: 'INDOOR_UNIT', typeName: 'DFM', defaultModel: 'DFM-60' },
  { id: 'tfa', label: 'Treated Fresh Air Unit (TFA)', shortLabel: 'TFA', category: 'INDOOR_UNIT', typeName: 'Fresh Air Unit', defaultModel: 'VTFA-56' },
  { id: 'hrv', label: 'HRV', shortLabel: 'HRV', category: 'INDOOR_UNIT', typeName: 'HRV', defaultModel: 'VHRV-1000' },
  { id: 'vsd', label: 'VSD', shortLabel: 'VSD', category: 'INDOOR_UNIT', typeName: 'VSD', defaultModel: 'VSD-48' },
  { id: 'vfm', label: 'VFM', shortLabel: 'VFM', category: 'INDOOR_UNIT', typeName: 'VFM', defaultModel: 'VFM-24' },
  { id: 'dlt', label: 'Discharge Line Temp Sensor (DLT)', shortLabel: 'DLT', category: 'OTHER_EQUIPMENT', typeName: 'DLT', defaultModel: 'BVS-DLT-01' },
  { id: 'ahu', label: 'AHU', shortLabel: 'AHU', category: 'INDOOR_UNIT', typeName: 'AHU', defaultModel: 'VAHU-96' },
  { id: 'wired', label: 'Wired Controller', shortLabel: 'Wired Ctrl', category: 'OTHER_EQUIPMENT', typeName: 'Wired Controller', defaultModel: 'BVC-WR02' },
  { id: 'central', label: 'Central Controller', shortLabel: 'Central Ctrl', category: 'OTHER_EQUIPMENT', typeName: 'Central Controller', defaultModel: 'BVC-CC64' },
];

export const TopDischargeOduIcon: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
    <rect x="4" y="3" width="28" height="30" rx="2" stroke="#0B2C52" strokeWidth="1.6" fill="#F8FAFC" />
    <rect x="7" y="6" width="10" height="14" stroke="#0052A5" strokeWidth="1.2" fill="#DBEAFE" />
    <rect x="19" y="6" width="10" height="14" stroke="#0052A5" strokeWidth="1.2" fill="#DBEAFE" />
    <line x1="7" y1="24" x2="29" y2="24" stroke="#64748B" strokeWidth="1.3" />
    <line x1="7" y1="27" x2="29" y2="27" stroke="#64748B" strokeWidth="1.3" />
    <line x1="7" y1="30" x2="29" y2="30" stroke="#64748B" strokeWidth="1.3" />
  </svg>
);

export const SideDischargeOduIcon: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
    <rect x="7" y="3" width="22" height="30" rx="2" stroke="#0B2C52" strokeWidth="1.6" fill="#F8FAFC" />
    <circle cx="15" cy="11.5" r="5.5" stroke="#0B2C52" strokeWidth="1.5" fill="#E2E8F0" />
    <circle cx="15" cy="23.5" r="5.5" stroke="#0B2C52" strokeWidth="1.5" fill="#E2E8F0" />
    <circle cx="15" cy="11.5" r="1.5" fill="#0B2C52" />
    <circle cx="15" cy="23.5" r="1.5" fill="#0B2C52" />
    <rect x="23" y="7" width="4" height="20" rx="1" fill="#DBEAFE" stroke="#94A3B8" strokeWidth="0.8" />
  </svg>
);

export const CadEquipmentSymbol: React.FC<{
  type: string;
  category: string;
  size?: number;
  stroke?: string;
}> = ({ type, category, size = 28, stroke = '#0B2C52' }) => {
  if (category === 'OUTDOOR_UNIT') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <rect x="4" y="4" width="28" height="28" rx="2" stroke={stroke} strokeWidth="2" fill="#EFF6FF" />
        <circle cx="14" cy="14" r="5" stroke={stroke} strokeWidth="1.6" />
        <circle cx="24" cy="14" r="4" stroke={stroke} strokeWidth="1.4" />
        <line x1="7" y1="25" x2="29" y2="25" stroke={stroke} strokeWidth="1.5" />
        <line x1="7" y1="28" x2="29" y2="28" stroke={stroke} strokeWidth="1.2" />
      </svg>
    );
  }
  if (category === 'REFRIGERANT_ACCESSORY' || type === 'Y Branch' || type === 'Branch Joint' || type === 'Refnet Joint' || type === 'Header') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <path d="M5 18 H16 L28 9 M16 18 L28 27" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="16" cy="18" r="3" fill={stroke} />
      </svg>
    );
  }
  if (type === 'Liquid' || category === 'PIPE') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <path d="M5 26 H16 V10 H31" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="5" cy="26" r="2.5" fill={stroke} />
        <circle cx="31" cy="10" r="2.5" fill={stroke} />
      </svg>
    );
  }
  if (type === 'DLT') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <rect x="7" y="8" width="16" height="20" rx="2" stroke={stroke} strokeWidth="1.8" fill="#FEF3C7" />
        <path d="M23 18 H31" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        <circle cx="31" cy="18" r="2.2" fill="#D97706" stroke={stroke} strokeWidth="1" />
        <path d="M15 22 V13" stroke="#D97706" strokeWidth="2" strokeLinecap="round" />
        <circle cx="15" cy="23" r="2.2" fill="#D97706" />
      </svg>
    );
  }
  if (type === 'DFM') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <rect x="8" y="4" width="20" height="28" rx="1.5" stroke={stroke} strokeWidth="1.8" fill="#F8FAFC" />
        <rect x="11" y="7" width="14" height="6" stroke={stroke} strokeWidth="1.3" fill="#DBEAFE" />
        <line x1="11" y1="18" x2="25" y2="18" stroke={stroke} strokeWidth="1.3" />
        <line x1="11" y1="22" x2="25" y2="22" stroke={stroke} strokeWidth="1.3" />
        <line x1="11" y1="26" x2="25" y2="26" stroke={stroke} strokeWidth="1.3" />
      </svg>
    );
  }
  if (type === 'Wired Controller' || type === 'Central Controller' || category === 'OTHER_EQUIPMENT') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <rect x="7" y="6" width="22" height="24" rx="2" stroke={stroke} strokeWidth="1.8" fill="#F8FAFC" />
        <rect x="10" y="9" width="16" height="9" stroke={stroke} strokeWidth="1.4" fill="#DBEAFE" />
        <circle cx="13" cy="24" r="1.5" fill={stroke} />
        <circle cx="18" cy="24" r="1.5" fill={stroke} />
        <circle cx="23" cy="24" r="1.5" fill={stroke} />
      </svg>
    );
  }
  if (type === '4-Way Cassette' || type === 'Compact') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <rect x="5" y="5" width="26" height="26" rx="2" stroke={stroke} strokeWidth="1.8" fill="#FFFFFF" />
        <rect x="11" y="11" width="14" height="14" stroke={stroke} strokeWidth="1.3" fill="#EFF6FF" />
        <path d="M18 6 V10 M18 26 V30 M6 18 H10 M26 18 H30" stroke={stroke} strokeWidth="1.5" />
      </svg>
    );
  }
  if (type === '2-Way Cassette' || type === '1-Way Cassette') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <rect x="4" y="10" width="28" height="16" rx="2" stroke={stroke} strokeWidth="1.8" fill="#FFFFFF" />
        <line x1="8" y1="15" x2="28" y2="15" stroke={stroke} strokeWidth="1.4" />
        {type === '2-Way Cassette' && <line x1="8" y1="21" x2="28" y2="21" stroke={stroke} strokeWidth="1.4" />}
      </svg>
    );
  }
  if (type === 'Ductable' || type === 'Concealed Ductable' || type === 'VSD' || type === 'AHU' || type === 'Fresh Air Unit' || type === 'HRV') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <rect x="4" y="9" width="28" height="18" stroke={stroke} strokeWidth="1.8" fill="#F8FAFC" />
        <path d="M4 9 L14 27 M14 9 L4 27" stroke={stroke} strokeWidth="1.2" opacity="0.55" />
        <circle cx="24" cy="18" r="5" stroke={stroke} strokeWidth="1.5" fill="#EFF6FF" />
      </svg>
    );
  }
  // High Wall, Floor/Ceiling, Vertical, VFM
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
      <rect x="4" y="10" width="28" height="15" rx="2" stroke={stroke} strokeWidth="1.8" fill="#FFFFFF" />
      <line x1="7" y1="20" x2="29" y2="20" stroke={stroke} strokeWidth="1.6" />
      <circle cx="27" cy="14" r="1.5" fill={stroke} />
    </svg>
  );
};

export function isSafeProductImageUrl(url?: string): boolean {
  if (!url) return false;
  return (
    /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(url) ||
    /^https:\/\/[^\s"'<>]+$/i.test(url)
  );
}

export const ProductThumb: React.FC<{
  imageDataUrl?: string;
  type: string;
  category: string;
  size?: number;
  alt?: string;
}> = ({ imageDataUrl, type, category, size = 28, alt = 'Product icon' }) => {
  if (isSafeProductImageUrl(imageDataUrl)) {
    return (
      <img
        src={imageDataUrl}
        alt={alt}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className="object-contain rounded-sm bg-white"
      />
    );
  }
  return <CadEquipmentSymbol type={type} category={category} size={size} />;
};

