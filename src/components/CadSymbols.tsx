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
  { id: 'concealed', label: 'Concealed Ductable', shortLabel: 'Concealed Ductable', category: 'INDOOR_UNIT', typeName: 'Concealed Ductable', defaultModel: 'DCD36' },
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
        <rect x="4" y="4" width="28" height="28" rx="1.5" stroke={stroke} strokeWidth="1.8" fill="#EFF6FF" />
        <circle cx="13.5" cy="13.5" r="5.2" stroke={stroke} strokeWidth="1.5" fill="#DBEAFE" />
        <circle cx="24" cy="13.5" r="4" stroke={stroke} strokeWidth="1.3" fill="#DBEAFE" />
        <line x1="7" y1="23" x2="29" y2="23" stroke={stroke} strokeWidth="1.4" />
        <line x1="7" y1="26.5" x2="29" y2="26.5" stroke={stroke} strokeWidth="1.2" />
        <line x1="7" y1="29.5" x2="29" y2="29.5" stroke={stroke} strokeWidth="1" />
      </svg>
    );
  }
  if (category === 'REFRIGERANT_ACCESSORY' || type === 'Y Branch' || type === 'Branch Joint' || type === 'Refnet Joint' || type === 'Header') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <path d="M4 18 H15 L29 8 M15 18 L29 28" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="13" y="15" width="5" height="6" rx="1" fill="#0052A5" />
        <circle cx="4" cy="18" r="2" fill={stroke} />
        <circle cx="29" cy="8" r="2" fill={stroke} />
        <circle cx="29" cy="28" r="2" fill={stroke} />
      </svg>
    );
  }
  if (type === 'Liquid' || category === 'PIPE') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <path d="M4 27 H15 V9 H32" stroke="#0052A5" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M8 31 H19 V13 H32" stroke="#0EA5E9" strokeWidth="1.5" strokeDasharray="3 2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="4" cy="27" r="2.2" fill={stroke} />
        <circle cx="32" cy="9" r="2.2" fill={stroke} />
      </svg>
    );
  }
  if (type === '1-Way Cassette') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <rect x="4" y="9" width="28" height="18" rx="1.5" stroke={stroke} strokeWidth="1.7" fill="#FFFFFF" />
        <rect x="8" y="13" width="20" height="5" fill="#DBEAFE" stroke={stroke} strokeWidth="1.1" />
        <path d="M12 23 H24 M18 20 V25" stroke="#0052A5" strokeWidth="1.4" />
      </svg>
    );
  }
  if (type === '2-Way Cassette') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <rect x="4" y="7" width="28" height="22" rx="1.5" stroke={stroke} strokeWidth="1.7" fill="#FFFFFF" />
        <rect x="7" y="10" width="22" height="4" fill="#DBEAFE" stroke={stroke} strokeWidth="1" />
        <rect x="10" y="16" width="16" height="4" fill="#EFF6FF" stroke={stroke} strokeWidth="1" />
        <rect x="7" y="22" width="22" height="4" fill="#DBEAFE" stroke={stroke} strokeWidth="1" />
      </svg>
    );
  }
  if (type === 'Compact') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <rect x="7" y="7" width="22" height="22" rx="2" stroke={stroke} strokeWidth="1.7" fill="#FFFFFF" />
        <rect x="12" y="12" width="12" height="12" stroke={stroke} strokeWidth="1.2" fill="#DBEAFE" />
        <path d="M18 8 V11 M18 25 V28 M8 18 H11 M25 18 H28" stroke="#0052A5" strokeWidth="1.5" />
      </svg>
    );
  }
  if (type === '4-Way Cassette') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <rect x="4" y="4" width="28" height="28" rx="1.5" stroke={stroke} strokeWidth="1.8" fill="#FFFFFF" />
        <rect x="10" y="10" width="16" height="16" stroke={stroke} strokeWidth="1.3" fill="#EFF6FF" />
        <path d="M18 5 V9 M18 27 V31 M5 18 H9 M27 18 H31" stroke="#0052A5" strokeWidth="1.8" />
        <circle cx="18" cy="18" r="2.2" fill={stroke} />
      </svg>
    );
  }
  if (type === 'Concealed Ductable') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <rect x="4" y="10" width="28" height="16" stroke={stroke} strokeWidth="1.7" fill="#F8FAFC" />
        <path d="M4 10 L13 26 M13 10 L4 26" stroke={stroke} strokeWidth="1.2" opacity="0.65" />
        <rect x="16" y="12" width="12" height="12" fill="#DBEAFE" stroke={stroke} strokeWidth="1.2" />
        <path d="M32 14 H35 M32 22 H35" stroke={stroke} strokeWidth="1.4" />
      </svg>
    );
  }
  if (type === 'Ductable') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <rect x="3" y="8" width="30" height="20" stroke={stroke} strokeWidth="1.8" fill="#F8FAFC" />
        <line x1="12" y1="8" x2="12" y2="28" stroke={stroke} strokeWidth="1.3" />
        <circle cx="22" cy="18" r="5.5" stroke="#0052A5" strokeWidth="1.5" fill="#DBEAFE" />
        <path d="M5 13 L10 23 M10 13 L5 23" stroke={stroke} strokeWidth="1.1" />
      </svg>
    );
  }
  if (type === 'DFM') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <rect x="7" y="4" width="22" height="28" rx="1.5" stroke={stroke} strokeWidth="1.8" fill="#F8FAFC" />
        <rect x="10" y="7" width="16" height="6" stroke={stroke} strokeWidth="1.2" fill="#DBEAFE" />
        <line x1="10" y1="17" x2="26" y2="17" stroke={stroke} strokeWidth="1.3" />
        <line x1="10" y1="21" x2="26" y2="21" stroke={stroke} strokeWidth="1.3" />
        <line x1="10" y1="25" x2="26" y2="25" stroke={stroke} strokeWidth="1.3" />
        <line x1="10" y1="29" x2="26" y2="29" stroke={stroke} strokeWidth="1.3" />
      </svg>
    );
  }
  if (type === 'Fresh Air Unit') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <rect x="4" y="8" width="28" height="20" stroke={stroke} strokeWidth="1.8" fill="#ECFDF5" />
        <path d="M7 15 H22 M19 12 L23 15 L19 18" stroke="#059669" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M7 22 H22 M19 19 L23 22 L19 25" stroke="#0052A5" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="26" y1="10" x2="26" y2="26" stroke={stroke} strokeWidth="1.3" strokeDasharray="2 2" />
      </svg>
    );
  }
  if (type === 'HRV') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <rect x="4" y="7" width="28" height="22" stroke={stroke} strokeWidth="1.7" fill="#F8FAFC" />
        <polygon points="18,10 25,18 18,26 11,18" fill="#DBEAFE" stroke="#0052A5" strokeWidth="1.3" />
        <path d="M6 12 L13 15 M23 21 L30 24" stroke="#D97706" strokeWidth="1.5" />
        <path d="M6 24 L13 21 M23 15 L30 12" stroke="#059669" strokeWidth="1.5" />
      </svg>
    );
  }
  if (type === 'VSD') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <rect x="4" y="9" width="28" height="18" rx="1.5" stroke={stroke} strokeWidth="1.7" fill="#EFF6FF" />
        <line x1="11" y1="9" x2="11" y2="27" stroke={stroke} strokeWidth="1.2" />
        <line x1="25" y1="9" x2="25" y2="27" stroke={stroke} strokeWidth="1.2" />
        <circle cx="18" cy="18" r="4.5" stroke="#0052A5" strokeWidth="1.5" fill="#FFFFFF" />
      </svg>
    );
  }
  if (type === 'VFM') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <rect x="6" y="7" width="24" height="22" rx="1.5" stroke={stroke} strokeWidth="1.7" fill="#FFFFFF" />
        <rect x="9" y="10" width="18" height="5" fill="#DBEAFE" stroke={stroke} strokeWidth="1.1" />
        <line x1="9" y1="20" x2="27" y2="20" stroke={stroke} strokeWidth="1.4" />
        <line x1="9" y1="24" x2="27" y2="24" stroke={stroke} strokeWidth="1.4" />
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
  if (type === 'AHU') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <rect x="3" y="8" width="30" height="20" stroke={stroke} strokeWidth="1.8" fill="#F1F5F9" />
        <rect x="6" y="11" width="6" height="14" fill="#DBEAFE" stroke={stroke} strokeWidth="1.1" />
        <rect x="14" y="11" width="6" height="14" fill="#FFFFFF" stroke={stroke} strokeWidth="1.1" />
        <circle cx="26" cy="18" r="4.5" stroke="#0052A5" strokeWidth="1.4" fill="#DBEAFE" />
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
  if (type === 'Vertical') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <rect x="9" y="3" width="18" height="30" rx="1.5" stroke={stroke} strokeWidth="1.8" fill="#FFFFFF" />
        <rect x="12" y="7" width="12" height="7" fill="#DBEAFE" stroke={stroke} strokeWidth="1.1" />
        <line x1="12" y1="22" x2="24" y2="22" stroke={stroke} strokeWidth="1.3" />
        <line x1="12" y1="26" x2="24" y2="26" stroke={stroke} strokeWidth="1.3" />
      </svg>
    );
  }
  // High Wall, Floor/Ceiling
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
      <rect x="4" y="10" width="28" height="15" rx="2" stroke={stroke} strokeWidth="1.8" fill="#FFFFFF" />
      <line x1="7" y1="20" x2="29" y2="20" stroke="#0052A5" strokeWidth="1.6" />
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

