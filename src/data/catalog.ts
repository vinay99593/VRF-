import { CatalogItem, EquipmentCategory } from '../types/vrf';

export const VRF_CATALOG: CatalogItem[] = [
  // INDOOR UNITS - Ductable
  {
    modelNumber: 'DSD48',
    category: 'INDOOR_UNIT',
    type: 'Ductable',
    manufacturer: 'Blue Star',
    shortLabel: 'Ductable 48',
    capacityKw: 14.0,
    heatingCapacityKw: 15.5,
    nominalPipeLiquidMm: 9.5,
    nominalPipeGasMm: 15.9,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: 'High Static Pressure Ductable IDU 4.0 TR',
  },
  {
    modelNumber: 'DSD60',
    category: 'INDOOR_UNIT',
    type: 'Ductable',
    manufacturer: 'Blue Star',
    shortLabel: 'Ductable 60',
    capacityKw: 16.0,
    heatingCapacityKw: 18.0,
    nominalPipeLiquidMm: 9.5,
    nominalPipeGasMm: 19.1,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: 'High Static Pressure Ductable IDU 4.5 TR',
  },
  {
    modelNumber: 'DSD96',
    category: 'INDOOR_UNIT',
    type: 'Ductable',
    manufacturer: 'Blue Star',
    shortLabel: 'Ductable 96',
    capacityKw: 28.0,
    heatingCapacityKw: 31.5,
    nominalPipeLiquidMm: 9.5,
    nominalPipeGasMm: 22.2,
    refrigerantType: 'R410A',
    electricalSpec: '415V / 3Ph / 50Hz',
    approved: true,
    description: 'High Static Pressure Ductable IDU 8.0 TR',
  },
  {
    modelNumber: 'DCD36',
    category: 'INDOOR_UNIT',
    type: 'Concealed Ductable',
    manufacturer: 'Blue Star',
    shortLabel: 'Concealed 36',
    capacityKw: 10.0,
    heatingCapacityKw: 11.2,
    nominalPipeLiquidMm: 9.5,
    nominalPipeGasMm: 15.9,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: 'Low Static Concealed Ductable IDU 2.8 TR',
  },
  // INDOOR UNITS - Compact & 4-Way Cassette
  {
    modelNumber: 'VCC08',
    category: 'INDOOR_UNIT',
    type: 'Compact',
    manufacturer: 'Blue Star',
    shortLabel: 'Compact 08',
    capacityKw: 2.2,
    heatingCapacityKw: 2.5,
    nominalPipeLiquidMm: 6.4,
    nominalPipeGasMm: 12.7,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: 'Compact 4-Way Cassette 0.6 TR',
  },
  {
    modelNumber: 'VCC10',
    category: 'INDOOR_UNIT',
    type: 'Compact',
    manufacturer: 'Blue Star',
    shortLabel: 'Compact 10',
    capacityKw: 2.8,
    heatingCapacityKw: 3.2,
    nominalPipeLiquidMm: 6.4,
    nominalPipeGasMm: 12.7,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: 'Compact 4-Way Cassette 0.8 TR',
  },
  {
    modelNumber: 'VLC16',
    category: 'INDOOR_UNIT',
    type: '4-Way Cassette',
    manufacturer: 'Blue Star',
    shortLabel: '4-Way 16',
    capacityKw: 4.5,
    heatingCapacityKw: 5.0,
    nominalPipeLiquidMm: 6.4,
    nominalPipeGasMm: 12.7,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: 'Standard 4-Way Cassette 1.3 TR',
  },
  {
    modelNumber: 'VLC18',
    category: 'INDOOR_UNIT',
    type: '4-Way Cassette',
    manufacturer: 'Blue Star',
    shortLabel: '4-Way 18',
    capacityKw: 5.6,
    heatingCapacityKw: 6.3,
    nominalPipeLiquidMm: 6.4,
    nominalPipeGasMm: 12.7,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: 'Standard 4-Way Cassette 1.6 TR',
  },
  {
    modelNumber: 'VLC48',
    category: 'INDOOR_UNIT',
    type: '4-Way Cassette',
    manufacturer: 'Blue Star',
    shortLabel: '4-Way 48',
    capacityKw: 14.0,
    heatingCapacityKw: 15.5,
    nominalPipeLiquidMm: 9.5,
    nominalPipeGasMm: 15.9,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: 'Large 4-Way Cassette 4.0 TR',
  },
  // INDOOR UNITS - 2-Way & 1-Way Cassette
  {
    modelNumber: 'V2W-18',
    category: 'INDOOR_UNIT',
    type: '2-Way Cassette',
    manufacturer: 'Blue Star',
    shortLabel: '2-Way 18',
    capacityKw: 5.6,
    heatingCapacityKw: 6.3,
    nominalPipeLiquidMm: 6.4,
    nominalPipeGasMm: 12.7,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: '2-Way Ceiling Cassette 1.6 TR',
  },
  {
    modelNumber: 'V2W-24',
    category: 'INDOOR_UNIT',
    type: '2-Way Cassette',
    manufacturer: 'Blue Star',
    shortLabel: '2-Way 24',
    capacityKw: 7.1,
    heatingCapacityKw: 8.0,
    nominalPipeLiquidMm: 9.5,
    nominalPipeGasMm: 15.9,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: '2-Way Ceiling Cassette 2.0 TR',
  },
  {
    modelNumber: 'V1W-12',
    category: 'INDOOR_UNIT',
    type: '1-Way Cassette',
    manufacturer: 'Blue Star',
    shortLabel: '1-Way 12',
    capacityKw: 3.6,
    heatingCapacityKw: 4.0,
    nominalPipeLiquidMm: 6.4,
    nominalPipeGasMm: 12.7,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: '1-Way Slim Cassette 1.0 TR',
  },
  {
    modelNumber: 'V1W-18',
    category: 'INDOOR_UNIT',
    type: '1-Way Cassette',
    manufacturer: 'Blue Star',
    shortLabel: '1-Way 18',
    capacityKw: 5.6,
    heatingCapacityKw: 6.3,
    nominalPipeLiquidMm: 6.4,
    nominalPipeGasMm: 12.7,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: '1-Way Slim Cassette 1.6 TR',
  },
  // High Wall, Floor/Ceiling, Vertical
  {
    modelNumber: 'VHW 12B',
    category: 'INDOOR_UNIT',
    type: 'High Wall',
    manufacturer: 'Blue Star',
    shortLabel: 'High Wall 12B',
    capacityKw: 3.6,
    heatingCapacityKw: 4.0,
    nominalPipeLiquidMm: 6.4,
    nominalPipeGasMm: 12.7,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: 'High Wall Mounted IDU 1.0 TR',
  },
  {
    modelNumber: 'VHW 18B',
    category: 'INDOOR_UNIT',
    type: 'High Wall',
    manufacturer: 'Blue Star',
    shortLabel: 'High Wall 18B',
    capacityKw: 5.6,
    heatingCapacityKw: 6.3,
    nominalPipeLiquidMm: 6.4,
    nominalPipeGasMm: 12.7,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: 'High Wall Mounted IDU 1.6 TR',
  },
  {
    modelNumber: 'VFC-24',
    category: 'INDOOR_UNIT',
    type: 'Floor/Ceiling',
    manufacturer: 'Blue Star',
    shortLabel: 'Fl/Ceil 24',
    capacityKw: 7.1,
    heatingCapacityKw: 8.0,
    nominalPipeLiquidMm: 9.5,
    nominalPipeGasMm: 15.9,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: 'Floor/Ceiling Convertible IDU 2.0 TR',
  },
  {
    modelNumber: 'VFS-48',
    category: 'INDOOR_UNIT',
    type: 'Vertical',
    manufacturer: 'Blue Star',
    shortLabel: 'Verticool 48',
    capacityKw: 14.0,
    heatingCapacityKw: 15.5,
    nominalPipeLiquidMm: 9.5,
    nominalPipeGasMm: 15.9,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: 'Vertical Floor Standing Verticool IDU 4.0 TR',
  },
  // Fresh Air, HRV, VSD, VFM, AHU
  {
    modelNumber: 'VTFA-56',
    category: 'INDOOR_UNIT',
    type: 'Fresh Air Unit',
    manufacturer: 'Blue Star',
    shortLabel: 'TFA 56',
    capacityKw: 14.0,
    heatingCapacityKw: 14.0,
    nominalPipeLiquidMm: 9.5,
    nominalPipeGasMm: 15.9,
    refrigerantType: 'R410A',
    electricalSpec: '415V / 3Ph / 50Hz',
    approved: true,
    description: 'Treated Fresh Air Unit 1000 CFM',
  },
  {
    modelNumber: 'VHRV-1000',
    category: 'INDOOR_UNIT',
    type: 'HRV',
    manufacturer: 'Blue Star',
    shortLabel: 'HRV 1000',
    capacityKw: 5.6,
    heatingCapacityKw: 5.6,
    nominalPipeLiquidMm: 6.4,
    nominalPipeGasMm: 12.7,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: 'Heat Recovery Ventilator 1000 CMH',
  },
  {
    modelNumber: 'VSD-48',
    category: 'INDOOR_UNIT',
    type: 'VSD',
    manufacturer: 'Blue Star',
    shortLabel: 'VSD 48',
    capacityKw: 14.0,
    heatingCapacityKw: 15.5,
    nominalPipeLiquidMm: 9.5,
    nominalPipeGasMm: 15.9,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: 'Variable Static Ductable Unit 4.0 TR',
  },
  {
    modelNumber: 'VFM-24',
    category: 'INDOOR_UNIT',
    type: 'VFM',
    manufacturer: 'Blue Star',
    shortLabel: 'VFM 24',
    capacityKw: 7.1,
    heatingCapacityKw: 8.0,
    nominalPipeLiquidMm: 9.5,
    nominalPipeGasMm: 15.9,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: 'Vertical Fan Module 2.0 TR',
  },
  {
    modelNumber: 'VAHU-96',
    category: 'INDOOR_UNIT',
    type: 'AHU',
    manufacturer: 'Blue Star',
    shortLabel: 'AHU Kit 96',
    capacityKw: 28.0,
    heatingCapacityKw: 31.5,
    nominalPipeLiquidMm: 9.5,
    nominalPipeGasMm: 22.2,
    refrigerantType: 'R410A',
    electricalSpec: '415V / 3Ph / 50Hz',
    dischargeCompatibility: 'Both',
    approved: true,
    description: 'VRF DX AHU Expansion Valve & Control Kit 8.0 TR',
  },
  // INDOOR UNITS - DFM (Ducted Floor Mounted)
  {
    modelNumber: 'DFM-60',
    category: 'INDOOR_UNIT',
    type: 'DFM',
    manufacturer: 'Blue Star',
    shortLabel: 'DFM 60',
    capacityKw: 16.0,
    heatingCapacityKw: 18.0,
    nominalPipeLiquidMm: 9.5,
    nominalPipeGasMm: 19.1,
    refrigerantType: 'R410A',
    electricalSpec: '415V / 3Ph / 50Hz',
    dischargeCompatibility: 'Both',
    approved: true,
    description: 'Ducted Floor Mounted IDU 4.5 TR',
  },
  {
    modelNumber: 'DFM-96',
    category: 'INDOOR_UNIT',
    type: 'DFM',
    manufacturer: 'Blue Star',
    shortLabel: 'DFM 96',
    capacityKw: 28.0,
    heatingCapacityKw: 31.5,
    nominalPipeLiquidMm: 9.5,
    nominalPipeGasMm: 22.2,
    refrigerantType: 'R410A',
    electricalSpec: '415V / 3Ph / 50Hz',
    dischargeCompatibility: 'Both',
    approved: true,
    description: 'Ducted Floor Mounted IDU 8.0 TR',
  },

  // OUTDOOR UNITS - Top Discharge (VRF V Plus)
  {
    modelNumber: 'IVRFB-12 TCN',
    category: 'OUTDOOR_UNIT',
    type: 'Individual Outdoor Unit',
    manufacturer: 'Blue Star',
    shortLabel: 'ODU 12 HP',
    dischargeType: 'Top Discharge',
    dischargeCompatibility: 'Top Discharge',
    capacityKw: 33.5,
    heatingCapacityKw: 37.5,
    hp: 12,
    nominalPipeLiquidMm: 12.7,
    nominalPipeGasMm: 25.4,
    refrigerantType: 'R410A',
    electricalSpec: '415V / 3Ph / 50Hz · MCA 26A',
    approved: true,
    description: 'VRF V Plus Top Discharge ODU 12 HP',
  },
  {
    modelNumber: 'IVRFB-16 TCN',
    category: 'OUTDOOR_UNIT',
    type: 'Individual Outdoor Unit',
    manufacturer: 'Blue Star',
    shortLabel: 'ODU 16 HP',
    dischargeType: 'Top Discharge',
    dischargeCompatibility: 'Top Discharge',
    capacityKw: 45.0,
    heatingCapacityKw: 50.0,
    hp: 16,
    nominalPipeLiquidMm: 12.7,
    nominalPipeGasMm: 28.6,
    refrigerantType: 'R410A',
    electricalSpec: '415V / 3Ph / 50Hz · MCA 34A',
    approved: true,
    description: 'VRF V Plus Top Discharge ODU 16 HP',
  },
  {
    modelNumber: 'IVRFB-20 TCN',
    category: 'OUTDOOR_UNIT',
    type: 'Individual Outdoor Unit',
    manufacturer: 'Blue Star',
    shortLabel: 'ODU 20 HP',
    dischargeType: 'Top Discharge',
    dischargeCompatibility: 'Top Discharge',
    capacityKw: 56.0,
    heatingCapacityKw: 63.0,
    hp: 20,
    nominalPipeLiquidMm: 15.9,
    nominalPipeGasMm: 28.6,
    refrigerantType: 'R410A',
    electricalSpec: '415V / 3Ph / 50Hz · MCA 42A',
    approved: true,
    description: 'VRF V Plus Top Discharge ODU 20 HP',
  },
  {
    modelNumber: 'IVRFB-40 TCN (20+20)',
    category: 'OUTDOOR_UNIT',
    type: 'Modular Outdoor Combination',
    manufacturer: 'Blue Star',
    shortLabel: 'Modular 40 HP',
    dischargeType: 'Top Discharge',
    dischargeCompatibility: 'Top Discharge',
    capacityKw: 112.0,
    heatingCapacityKw: 126.0,
    hp: 40,
    nominalPipeLiquidMm: 19.1,
    nominalPipeGasMm: 41.3,
    refrigerantType: 'R410A',
    electricalSpec: '415V / 3Ph / 50Hz · Dual 42A Feed',
    approved: true,
    description: 'Modular Dual ODU Combination 40 HP (Top Discharge)',
  },

  // OUTDOOR UNITS - Side Discharge (VRF V S Series)
  {
    modelNumber: 'IVRFB-04SC',
    category: 'OUTDOOR_UNIT',
    type: 'Individual Outdoor Unit',
    manufacturer: 'Blue Star',
    shortLabel: 'Side ODU 4 HP',
    dischargeType: 'Side Discharge',
    dischargeCompatibility: 'Side Discharge',
    capacityKw: 11.2,
    heatingCapacityKw: 12.4,
    hp: 4,
    nominalPipeLiquidMm: 9.5,
    nominalPipeGasMm: 15.9,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: 'VRF V S Side Discharge ODU 4 HP',
  },
  {
    modelNumber: 'IVRFB-06SC',
    category: 'OUTDOOR_UNIT',
    type: 'Individual Outdoor Unit',
    manufacturer: 'Blue Star',
    shortLabel: 'Side ODU 6 HP',
    dischargeType: 'Side Discharge',
    dischargeCompatibility: 'Side Discharge',
    capacityKw: 16.9,
    heatingCapacityKw: 18.6,
    hp: 6,
    nominalPipeLiquidMm: 9.5,
    nominalPipeGasMm: 19.1,
    refrigerantType: 'R410A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: 'VRF V S Side Discharge ODU 6 HP',
  },
  {
    modelNumber: 'IVRFB-08SC',
    category: 'OUTDOOR_UNIT',
    type: 'Individual Outdoor Unit',
    manufacturer: 'Blue Star',
    shortLabel: 'Side ODU 8 HP',
    dischargeType: 'Side Discharge',
    dischargeCompatibility: 'Side Discharge',
    capacityKw: 22.4,
    heatingCapacityKw: 24.8,
    hp: 8,
    nominalPipeLiquidMm: 9.5,
    nominalPipeGasMm: 19.1,
    refrigerantType: 'R410A',
    electricalSpec: '415V / 3Ph / 50Hz',
    approved: true,
    description: 'VRF V S Side Discharge ODU 8 HP',
  },
  {
    modelNumber: 'IVRFB-10SC',
    category: 'OUTDOOR_UNIT',
    type: 'Individual Outdoor Unit',
    manufacturer: 'Blue Star',
    shortLabel: 'Side ODU 10 HP',
    dischargeType: 'Side Discharge',
    dischargeCompatibility: 'Side Discharge',
    capacityKw: 28.0,
    heatingCapacityKw: 31.0,
    hp: 10,
    nominalPipeLiquidMm: 9.5,
    nominalPipeGasMm: 22.2,
    refrigerantType: 'R410A',
    electricalSpec: '415V / 3Ph / 50Hz',
    approved: true,
    description: 'VRF V S Side Discharge ODU 10 HP',
  },
  {
    modelNumber: 'IVRFB-12SC',
    category: 'OUTDOOR_UNIT',
    type: 'Individual Outdoor Unit',
    manufacturer: 'Blue Star',
    shortLabel: 'Side ODU 12 HP',
    dischargeType: 'Side Discharge',
    dischargeCompatibility: 'Side Discharge',
    capacityKw: 33.6,
    heatingCapacityKw: 37.0,
    hp: 12,
    nominalPipeLiquidMm: 12.7,
    nominalPipeGasMm: 25.4,
    refrigerantType: 'R410A',
    electricalSpec: '415V / 3Ph / 50Hz',
    approved: true,
    description: 'VRF V S Side Discharge ODU 12 HP',
  },
  {
    modelNumber: 'IVRFB-16SC',
    category: 'OUTDOOR_UNIT',
    type: 'Individual Outdoor Unit',
    manufacturer: 'Blue Star',
    shortLabel: 'Side ODU 16 HP',
    dischargeType: 'Side Discharge',
    dischargeCompatibility: 'Side Discharge',
    capacityKw: 45.0,
    heatingCapacityKw: 49.5,
    hp: 16,
    nominalPipeLiquidMm: 12.7,
    nominalPipeGasMm: 28.6,
    refrigerantType: 'R410A',
    electricalSpec: '415V / 3Ph / 50Hz',
    approved: true,
    description: 'VRF V S Side Discharge ODU 16 HP',
  },

  // REFRIGERANT ACCESSORIES (Refnets & Headers)
  {
    modelNumber: 'A BVRJ-5-6-I',
    category: 'REFRIGERANT_ACCESSORY',
    type: 'Y Branch',
    manufacturer: 'Blue Star',
    shortLabel: 'Y-Branch A',
    capacityKw: 0,
    heatingCapacityKw: 0,
    nominalPipeLiquidMm: 9.5,
    nominalPipeGasMm: 15.9,
    supportedCapacityMinKw: 0,
    supportedCapacityMaxKw: 22.4,
    refrigerantType: 'R410A',
    electricalSpec: 'N/A',
    approved: true,
    description: 'Indoor Y-Branch Kit (<= 22.4 kW downstream)',
  },
  {
    modelNumber: 'B BVRJ-8-19-I',
    category: 'REFRIGERANT_ACCESSORY',
    type: 'Y Branch',
    manufacturer: 'Blue Star',
    shortLabel: 'Y-Branch B',
    capacityKw: 0,
    heatingCapacityKw: 0,
    nominalPipeLiquidMm: 12.7,
    nominalPipeGasMm: 22.2,
    supportedCapacityMinKw: 22.41,
    supportedCapacityMaxKw: 63.0,
    refrigerantType: 'R410A',
    electricalSpec: 'N/A',
    approved: true,
    description: 'Indoor Y-Branch Kit (22.4 - 63.0 kW downstream)',
  },
  {
    modelNumber: 'C BVRJ-24-63-I',
    category: 'REFRIGERANT_ACCESSORY',
    type: 'Branch Joint',
    manufacturer: 'Blue Star',
    shortLabel: 'Branch Joint C',
    capacityKw: 0,
    heatingCapacityKw: 0,
    nominalPipeLiquidMm: 15.9,
    nominalPipeGasMm: 28.6,
    supportedCapacityMinKw: 63.01,
    supportedCapacityMaxKw: 180.0,
    refrigerantType: 'R410A',
    electricalSpec: 'N/A',
    approved: true,
    description: 'Main Indoor Branch Joint Kit (> 63.0 kW downstream)',
  },
  {
    modelNumber: 'O BVRJ-24-63-O',
    category: 'REFRIGERANT_ACCESSORY',
    type: 'Refnet Joint',
    manufacturer: 'Blue Star',
    shortLabel: 'Outdoor Refnet O',
    capacityKw: 0,
    heatingCapacityKw: 0,
    nominalPipeLiquidMm: 19.1,
    nominalPipeGasMm: 34.9,
    supportedCapacityMinKw: 33.0,
    supportedCapacityMaxKw: 224.0,
    refrigerantType: 'R410A',
    electricalSpec: 'N/A',
    approved: true,
    description: 'Outdoor Multi-Module Refnet Balancing Kit',
  },
  {
    modelNumber: 'BVRH-4-I',
    category: 'REFRIGERANT_ACCESSORY',
    type: 'Header',
    manufacturer: 'Blue Star',
    shortLabel: '4-Way Header',
    capacityKw: 0,
    heatingCapacityKw: 0,
    nominalPipeLiquidMm: 12.7,
    nominalPipeGasMm: 22.2,
    supportedCapacityMinKw: 5.0,
    supportedCapacityMaxKw: 45.0,
    refrigerantType: 'R410A',
    electricalSpec: 'N/A',
    approved: true,
    description: '4-Port Refrigerant Distribution Header',
  },

  // OTHER EQUIPMENT (Controllers & Accessories)
  {
    modelNumber: 'BVC-WR02',
    category: 'OTHER_EQUIPMENT',
    type: 'Wired Controller',
    manufacturer: 'Blue Star',
    shortLabel: 'Wired Ctrl',
    capacityKw: 0,
    heatingCapacityKw: 0,
    refrigerantType: 'N/A',
    electricalSpec: '12V DC Comm Bus',
    approved: true,
    description: 'Backlit LCD Wired Zone Controller',
  },
  {
    modelNumber: 'BVC-CC64',
    category: 'OTHER_EQUIPMENT',
    type: 'Central Controller',
    manufacturer: 'Blue Star',
    shortLabel: 'Central Ctrl',
    capacityKw: 0,
    heatingCapacityKw: 0,
    refrigerantType: 'N/A',
    electricalSpec: '230V AC / RS485',
    approved: true,
    description: 'Touchscreen Central Controller (up to 64 IDUs)',
  },
  {
    modelNumber: 'BVC-BMS-GW',
    category: 'OTHER_EQUIPMENT',
    type: 'Communication Accessory',
    manufacturer: 'Blue Star',
    shortLabel: 'BMS Gateway',
    capacityKw: 0,
    heatingCapacityKw: 0,
    refrigerantType: 'N/A',
    electricalSpec: '24V DC / BACnet IP',
    approved: true,
    description: 'BACnet / Modbus Communication Interface',
  },
  {
    modelNumber: 'BVD-PUMP-01',
    category: 'OTHER_EQUIPMENT',
    type: 'Drain Accessory',
    manufacturer: 'Blue Star',
    shortLabel: 'Drain Pump',
    capacityKw: 0,
    heatingCapacityKw: 0,
    refrigerantType: 'N/A',
    electricalSpec: '230V / 1Ph / 50Hz',
    approved: true,
    description: 'External Condensate Lift Pump Kit',
  },
  {
    modelNumber: 'BVE-ISOL-32A',
    category: 'OTHER_EQUIPMENT',
    type: 'Electrical Accessory',
    manufacturer: 'Blue Star',
    shortLabel: 'Isolator 32A',
    capacityKw: 0,
    heatingCapacityKw: 0,
    refrigerantType: 'N/A',
    electricalSpec: '415V / 3Ph / 32A IP65',
    dischargeCompatibility: 'Both',
    approved: true,
    description: '3-Phase Weatherproof ODU Isolator Switch',
  },
  {
    modelNumber: 'BVS-DLT-01',
    category: 'OTHER_EQUIPMENT',
    type: 'DLT',
    manufacturer: 'Blue Star',
    shortLabel: 'DLT Sensor',
    capacityKw: 0,
    heatingCapacityKw: 0,
    refrigerantType: 'R410A',
    electricalSpec: '24V DC Thermistor Sensor Loop',
    dischargeCompatibility: 'Both',
    approved: true,
    description: 'Discharge Line Temperature (DLT) Sensor & Protection Kit',
  },
];

export const CATEGORY_LABELS: Record<EquipmentCategory, string> = {
  INDOOR_UNIT: 'Indoor Units',
  OUTDOOR_UNIT: 'Outdoor Units',
  REFRIGERANT_ACCESSORY: 'Refrigerant Accessories',
  OTHER_EQUIPMENT: 'Other Equipment',
};

export function isCatalogItemCompatibleWithDischarge(
  item: CatalogItem,
  discharge: 'Top Discharge' | 'Side Discharge'
): boolean {
  const compat = item.dischargeCompatibility || item.dischargeType;
  if (compat === 'Top Discharge') return discharge === 'Top Discharge';
  if (compat === 'Side Discharge') return discharge === 'Side Discharge';
  return true;
}

export function findCatalogModel(
  modelNumber: string,
  customCatalog: CatalogItem[] = VRF_CATALOG
): CatalogItem | undefined {
  return customCatalog.find(
    (item) => item.modelNumber.toLowerCase() === modelNumber.toLowerCase()
  );
}

export function mmToInchLabel(mm: number | null | undefined): string {
  if (!mm || mm <= 0) return '—';
  const rounded = Number(mm.toFixed(1));
  const map: Record<number, string> = {
    6.4: '1/4"',
    9.5: '3/8"',
    12.7: '1/2"',
    15.9: '5/8"',
    19.1: '3/4"',
    22.2: '7/8"',
    25.4: '1"',
    28.6: '1-1/8"',
    31.8: '1-1/4"',
    34.9: '1-3/8"',
    38.1: '1-1/2"',
    41.3: '1-5/8"',
    44.5: '1-3/4"',
    54.0: '2-1/8"',
  };
  return map[rounded] || `${(mm / 25.4).toFixed(2)}"`;
}

export const DEFAULT_FIRST_BRANCH_IDU_STANDARDS: import('../types/vrf').FirstBranchIduPipeStandard[] = [
  {
    capacityRangeLabel: '≤ 5.6 kW (≤ 1.59 TR)',
    minCapacityKw: 0,
    maxCapacityKw: 5.6,
    minCapacityTr: 0,
    maxCapacityTr: Number((5.6 / 3.517).toFixed(2)),
    suctionDiaMm: 12.7,
    suctionDiaIn: '1/2"',
    liquidDiaMm: 6.4,
    liquidDiaIn: '1/4"',
    notes: 'Table 4 BL — Sum of Connected IDU Capacity',
  },
  {
    capacityRangeLabel: '5.61 – 16.0 kW (1.60 – 4.55 TR)',
    minCapacityKw: 5.61,
    maxCapacityKw: 16.0,
    minCapacityTr: Number((5.61 / 3.517).toFixed(2)),
    maxCapacityTr: Number((16.0 / 3.517).toFixed(2)),
    suctionDiaMm: 15.9,
    suctionDiaIn: '5/8"',
    liquidDiaMm: 9.5,
    liquidDiaIn: '3/8"',
    notes: 'Table 4 BL — Sum of Connected IDU Capacity',
  },
  {
    capacityRangeLabel: '16.01 – 22.4 kW (4.55 – 6.37 TR)',
    minCapacityKw: 16.01,
    maxCapacityKw: 22.4,
    minCapacityTr: Number((16.01 / 3.517).toFixed(2)),
    maxCapacityTr: Number((22.4 / 3.517).toFixed(2)),
    suctionDiaMm: 19.1,
    suctionDiaIn: '3/4"',
    liquidDiaMm: 9.5,
    liquidDiaIn: '3/8"',
    notes: 'Table 4 BL — Sum of Connected IDU Capacity',
  },
  {
    capacityRangeLabel: '22.41 – 33.5 kW (6.37 – 9.53 TR)',
    minCapacityKw: 22.41,
    maxCapacityKw: 33.5,
    minCapacityTr: Number((22.41 / 3.517).toFixed(2)),
    maxCapacityTr: Number((33.5 / 3.517).toFixed(2)),
    suctionDiaMm: 22.2,
    suctionDiaIn: '7/8"',
    liquidDiaMm: 12.7,
    liquidDiaIn: '1/2"',
    notes: 'Table 4 BL — Sum of Connected IDU Capacity',
  },
  {
    capacityRangeLabel: '33.51 – 45.0 kW (9.53 – 12.79 TR)',
    minCapacityKw: 33.51,
    maxCapacityKw: 45.0,
    minCapacityTr: Number((33.51 / 3.517).toFixed(2)),
    maxCapacityTr: Number((45.0 / 3.517).toFixed(2)),
    suctionDiaMm: 28.6,
    suctionDiaIn: '1-1/8"',
    liquidDiaMm: 12.7,
    liquidDiaIn: '1/2"',
    notes: 'Table 4 BL — Sum of Connected IDU Capacity',
  },
  {
    capacityRangeLabel: '45.01 – 68.0 kW (12.80 – 19.33 TR)',
    minCapacityKw: 45.01,
    maxCapacityKw: 68.0,
    minCapacityTr: Number((45.01 / 3.517).toFixed(2)),
    maxCapacityTr: Number((68.0 / 3.517).toFixed(2)),
    suctionDiaMm: 28.6,
    suctionDiaIn: '1-1/8"',
    liquidDiaMm: 15.9,
    liquidDiaIn: '5/8"',
    notes: 'Table 4 BL — Sum of Connected IDU Capacity',
  },
  {
    capacityRangeLabel: '68.01 – 101.0 kW (19.34 – 28.72 TR)',
    minCapacityKw: 68.01,
    maxCapacityKw: 101.0,
    minCapacityTr: Number((68.01 / 3.517).toFixed(2)),
    maxCapacityTr: Number((101.0 / 3.517).toFixed(2)),
    suctionDiaMm: 34.9,
    suctionDiaIn: '1-3/8"',
    liquidDiaMm: 19.1,
    liquidDiaIn: '3/4"',
    notes: 'Table 4 BL — Sum of Connected IDU Capacity',
  },
  {
    capacityRangeLabel: '101.01 – 135.0 kW (28.72 – 38.38 TR)',
    minCapacityKw: 101.01,
    maxCapacityKw: 135.0,
    minCapacityTr: Number((101.01 / 3.517).toFixed(2)),
    maxCapacityTr: Number((135.0 / 3.517).toFixed(2)),
    suctionDiaMm: 41.3,
    suctionDiaIn: '1-5/8"',
    liquidDiaMm: 19.1,
    liquidDiaIn: '3/4"',
    notes: 'Table 4 BL — Sum of Connected IDU Capacity',
  },
  {
    capacityRangeLabel: '> 135.0 kW (> 38.38 TR)',
    minCapacityKw: 135.01,
    maxCapacityKw: 999.0,
    minCapacityTr: Number((135.01 / 3.517).toFixed(2)),
    maxCapacityTr: 284.0,
    suctionDiaMm: 44.5,
    suctionDiaIn: '1-3/4"',
    liquidDiaMm: 22.2,
    liquidDiaIn: '7/8"',
    notes: 'Table 4 BL — Sum of Connected IDU Capacity',
  },
];

export const DEFAULT_TECHNICAL_STANDARDS: import('../types/vrf').TechnicalStandardsBundle = {
  oduBranchPiping: VRF_CATALOG.filter((c) => c.category === 'OUTDOOR_UNIT').map((odu) => ({
    oduHp: odu.hp || 0,
    coolingCapacityKw: odu.capacityKw,
    dischargeType: odu.dischargeType || odu.dischargeCompatibility || 'Top Discharge',
    suctionDiaMm: odu.nominalPipeGasMm || 28.6,
    suctionDiaIn: mmToInchLabel(odu.nominalPipeGasMm || 28.6),
    liquidDiaMm: odu.nominalPipeLiquidMm || 12.7,
    liquidDiaIn: mmToInchLabel(odu.nominalPipeLiquidMm || 12.7),
    notes: `${odu.modelNumber} OL/ML Standard`,
  })),
  firstBranchIduPiping: DEFAULT_FIRST_BRANCH_IDU_STANDARDS,
  oduFieldConnections: VRF_CATALOG.filter((c) => c.category === 'OUTDOOR_UNIT').map((odu) => {
    const isTop = (odu.dischargeType || odu.dischargeCompatibility) !== 'Side Discharge';
    const oilMm = isTop ? 9.5 : null;
    return {
      dischargeType: isTop ? 'Top Discharge' : 'Side Discharge',
      modelNumber: odu.modelNumber,
      oduHp: odu.hp || 0,
      coolingCapacityKw: odu.capacityKw,
      suctionDiaMm: odu.nominalPipeGasMm || 28.6,
      suctionDiaIn: mmToInchLabel(odu.nominalPipeGasMm || 28.6),
      liquidDiaMm: odu.nominalPipeLiquidMm || 12.7,
      liquidDiaIn: mmToInchLabel(odu.nominalPipeLiquidMm || 12.7),
      oilEqualisingMm: oilMm,
      oilEqualisingIn: oilMm ? mmToInchLabel(oilMm) : '—',
      notes: odu.description,
    };
  }),
  iduFieldConnections: VRF_CATALOG.filter((c) => c.category === 'INDOOR_UNIT').map((idu) => ({
    modelNumber: idu.modelNumber,
    iduType: idu.type,
    capacityTr: Number((idu.capacityKw / 3.517).toFixed(2)),
    coolingCapacityKw: idu.capacityKw,
    suctionDiaMm: idu.nominalPipeGasMm || (idu.capacityKw <= 5.6 ? 12.7 : 15.9),
    suctionDiaIn: mmToInchLabel(idu.nominalPipeGasMm || (idu.capacityKw <= 5.6 ? 12.7 : 15.9)),
    liquidDiaMm: idu.nominalPipeLiquidMm || (idu.capacityKw <= 5.6 ? 6.4 : 9.5),
    liquidDiaIn: mmToInchLabel(idu.nominalPipeLiquidMm || (idu.capacityKw <= 5.6 ? 6.4 : 9.5)),
    notes: idu.description,
  })),
  refnetStandards: VRF_CATALOG.filter((c) => c.category === 'REFRIGERANT_ACCESSORY').map((ref) => {
    const isOduSide = ref.modelNumber.endsWith('-O') || ref.shortLabel.toLowerCase().includes('outdoor');
    const minKw = ref.supportedCapacityMinKw ?? 0;
    const maxKw = ref.supportedCapacityMaxKw ?? 224;
    return {
      refnetSide: isOduSide ? 'ODU_SIDE_INTERCONNECT' : 'IDU_SIDE',
      modelNumber: ref.modelNumber,
      capacityRangeLabel: `${minKw.toFixed(1)} – ${maxKw.toFixed(1)} kW (${(minKw / 3.517).toFixed(1)} – ${(maxKw / 3.517).toFixed(1)} TR)`,
      minCapacityKw: minKw,
      maxCapacityKw: maxKw,
      minCapacityTr: Number((minKw / 3.517).toFixed(2)),
      maxCapacityTr: Number((maxKw / 3.517).toFixed(2)),
      suctionDiaMm: ref.nominalPipeGasMm ?? null,
      liquidDiaMm: ref.nominalPipeLiquidMm ?? null,
      notes: ref.description,
    };
  }),
};

export const MAX_ODUS_PER_SYSTEM = 4;

/**
 * Selects the best compatible ODU model matching the project discharge type
 * for a given capacity deficit (kW). Never mixes Top and Side discharge.
 */
export function findCompatibleOduForDeficit(
  deficitKw: number,
  dischargeType: 'Top Discharge' | 'Side Discharge',
  catalog: CatalogItem[] = VRF_CATALOG
): CatalogItem | null {
  const compatible = catalog
    .filter(
      (c) =>
        c.category === 'OUTDOOR_UNIT' &&
        c.capacityKw > 0 &&
        isCatalogItemCompatibleWithDischarge(c, dischargeType)
    )
    .sort((a, b) => a.capacityKw - b.capacityKw);
  if (compatible.length === 0) return null;
  return (
    compatible.find((c) => c.capacityKw >= deficitKw) ||
    compatible[compatible.length - 1]
  );
}

/**
 * Separate Function: Table 4 Pipe Sizing (First Branch to IDUs - BL)
 * Strictly calculated using the SUM of IDU cooling capacity (never ODU TR alone).
 * Emits missingRangeWarning instead of inventing specs when a range is missing.
 */
export function calculateFirstBranchPipesFromIduSum(
  totalIduCapacityKw: number,
  standards: import('../types/vrf').FirstBranchIduPipeStandard[] = DEFAULT_FIRST_BRANCH_IDU_STANDARDS
) {
  const safeKw = Math.max(0, totalIduCapacityKw);
  const rows = (standards.length > 0 ? standards : DEFAULT_FIRST_BRANCH_IDU_STANDARDS)
    .slice()
    .sort((a, b) => a.maxCapacityKw - b.maxCapacityKw);

  if (rows.length === 0) {
    return {
      matchedRow: null,
      totalIduKw: Number(safeKw.toFixed(2)),
      totalIduTr: Number((safeKw / 3.517).toFixed(2)),
      suctionMm: 0,
      suctionIn: '—',
      liquidMm: 0,
      liquidIn: '—',
      missingRangeWarning: 'Table 4 First Branch pipe sizing standards are empty.',
    };
  }

  if (safeKw <= 0) {
    return {
      matchedRow: null,
      totalIduKw: 0,
      totalIduTr: 0,
      suctionMm: 0,
      suctionIn: '—',
      liquidMm: 0,
      liquidIn: '—',
      missingRangeWarning: 'Connected IDU capacity is 0 kW — connect IDUs to calculate pipe sizes.',
    };
  }

  const exactMatch = rows.find((r) => safeKw >= r.minCapacityKw && safeKw <= r.maxCapacityKw);
  const nextUpper = !exactMatch ? rows.find((r) => safeKw <= r.maxCapacityKw) : undefined;
  const maxRow = rows[rows.length - 1];
  const matched = exactMatch || nextUpper || null;

  if (!matched) {
    return {
      matchedRow: null,
      totalIduKw: Number(safeKw.toFixed(2)),
      totalIduTr: Number((safeKw / 3.517).toFixed(2)),
      suctionMm: 0,
      suctionIn: '—',
      liquidMm: 0,
      liquidIn: '—',
      missingRangeWarning: `Connected IDU load ${safeKw.toFixed(1)} kW (${(safeKw / 3.517).toFixed(2)} TR) exceeds maximum verified Table 4 range (${maxRow.maxCapacityKw} kW / ${maxRow.maxCapacityTr} TR). Split into another VRF system.`,
    };
  }

  return {
    matchedRow: matched,
    totalIduKw: Number(safeKw.toFixed(2)),
    totalIduTr: Number((safeKw / 3.517).toFixed(2)),
    suctionMm: matched.suctionDiaMm,
    suctionIn: matched.suctionDiaIn || mmToInchLabel(matched.suctionDiaMm),
    liquidMm: matched.liquidDiaMm,
    liquidIn: matched.liquidDiaIn || mmToInchLabel(matched.liquidDiaMm),
    missingRangeWarning: undefined as string | undefined,
  };
}

/**
 * Separate Function: Refnet Selection split strictly into IDU Side Refnet vs ODU Side Interconnecting Refnet.
 * Emits missingRangeWarning instead of silently inventing specs when capacity is outside the table.
 */
export function selectSeparateRefnetModels(
  totalIduCapacityKw: number,
  totalOduCapacityKw: number,
  oduCount: number,
  refnetStandards: import('../types/vrf').RefnetStandardItem[] = DEFAULT_TECHNICAL_STANDARDS.refnetStandards
) {
  const table =
    refnetStandards.length > 0 ? refnetStandards : DEFAULT_TECHNICAL_STANDARDS.refnetStandards;

  const iduSideOptions = table
    .filter((r) => r.refnetSide === 'IDU_SIDE')
    .slice()
    .sort((a, b) => a.maxCapacityKw - b.maxCapacityKw);
  // Prefer standard BVRJ Y-branch Refnet kits over multi-port BVRH headers for auto-selection
  const iduBranchCandidates = [
    ...iduSideOptions.filter((r) => !r.modelNumber.toUpperCase().includes('BVRH')),
    ...iduSideOptions.filter((r) => r.modelNumber.toUpperCase().includes('BVRH')),
  ];
  const oduSideOptions = table
    .filter((r) => r.refnetSide === 'ODU_SIDE_INTERCONNECT')
    .slice()
    .sort((a, b) => a.maxCapacityKw - b.maxCapacityKw);

  const safeIduKw = Math.max(0, totalIduCapacityKw);
  let missingIduRefnetWarning: string | undefined;
  let recommendedIduSide: import('../types/vrf').RefnetStandardItem | null = null;

  if (safeIduKw > 0) {
    recommendedIduSide =
      iduBranchCandidates.find((r) => safeIduKw >= r.minCapacityKw && safeIduKw <= r.maxCapacityKw) ||
      iduBranchCandidates.find((r) => safeIduKw <= r.maxCapacityKw) ||
      null;
    if (!recommendedIduSide) {
      missingIduRefnetWarning =
        iduSideOptions.length === 0
          ? 'No IDU-side Refnet standards configured.'
          : `Downstream IDU load ${safeIduKw.toFixed(1)} kW exceeds maximum IDU-side Refnet range (${iduSideOptions[iduSideOptions.length - 1].maxCapacityKw} kW).`;
    }
  } else {
    recommendedIduSide = iduBranchCandidates[0] || null;
  }

  const safeOduKw = Math.max(0, totalOduCapacityKw);
  let missingOduRefnetWarning: string | undefined;
  let recommendedOduSide: import('../types/vrf').RefnetStandardItem | null = null;

  if (oduCount > 1) {
    recommendedOduSide =
      oduSideOptions.find((r) => safeOduKw >= r.minCapacityKw && safeOduKw <= r.maxCapacityKw) ||
      oduSideOptions.find((r) => safeOduKw <= r.maxCapacityKw) ||
      null;
    if (!recommendedOduSide) {
      missingOduRefnetWarning =
        oduSideOptions.length === 0
          ? 'No ODU-side interconnecting Refnet standards configured.'
          : `Total ODU capacity ${safeOduKw.toFixed(1)} kW exceeds maximum ODU-side Refnet range (${oduSideOptions[oduSideOptions.length - 1].maxCapacityKw} kW).`;
    }
  }

  return {
    iduSideOptions,
    recommendedIduSide,
    oduSideOptions,
    recommendedOduSide,
    missingIduRefnetWarning,
    missingOduRefnetWarning,
  };
}

/**
 * Recommends a compatible Refnet model strictly from refnetStandards based on downstream capacity (kW).
 * Prefers standard BVRJ Y-branch kits over BVRH headers and returns null if no standard range matches.
 */
export function recommendRefnetModel(
  downstreamKw: number,
  isOutdoorHeader = false,
  refnetStandards: import('../types/vrf').RefnetStandardItem[] = DEFAULT_TECHNICAL_STANDARDS.refnetStandards
): string | null {
  const table =
    refnetStandards.length > 0 ? refnetStandards : DEFAULT_TECHNICAL_STANDARDS.refnetStandards;
  const side = isOutdoorHeader ? 'ODU_SIDE_INTERCONNECT' : 'IDU_SIDE';
  const sorted = table
    .filter((r) => r.refnetSide === side)
    .slice()
    .sort((a, b) => a.maxCapacityKw - b.maxCapacityKw);
  const candidates = isOutdoorHeader
    ? sorted
    : [
        ...sorted.filter((r) => !r.modelNumber.toUpperCase().includes('BVRH')),
        ...sorted.filter((r) => r.modelNumber.toUpperCase().includes('BVRH')),
      ];

  if (candidates.length === 0) return null;
  if (downstreamKw <= 0) return candidates[0].modelNumber;
  const matched =
    candidates.find((r) => downstreamKw >= r.minCapacityKw && downstreamKw <= r.maxCapacityKw) ||
    candidates.find((r) => downstreamKw <= r.maxCapacityKw);
  return matched ? matched.modelNumber : null;
}

/**
 * Manufacturer VRF Piping Selection Table (Blue Star Table 4 First Branch to IDUs BL)
 * Calculates standard Liquid & Suction/Gas copper pipe diameters (mm) from downstream IDU sum capacity (kW)
 */
export function calculatePipeDiametersForCapacity(
  downstreamKw: number,
  pipeType: 'Liquid' | 'Gas' | 'Suction' | 'Oil Equalising' = 'Liquid',
  firstBranchStandards?: import('../types/vrf').FirstBranchIduPipeStandard[]
): { liquidMm: number; gasMm: number; missingRangeWarning?: string } {
  if (pipeType === 'Oil Equalising') {
    return { liquidMm: 6.4, gasMm: 6.4 };
  }
  const calc = calculateFirstBranchPipesFromIduSum(downstreamKw, firstBranchStandards);
  return {
    liquidMm: calc.liquidMm,
    gasMm: calc.suctionMm,
    missingRangeWarning: calc.missingRangeWarning,
  };
}

/**
 * Maps toolbar category labels (e.g., "1-Way", "TFA", "4-Way") to verified catalog EquipmentType strings.
 */
export function matchIduCategoryType(catalogType: string, requestedCategory: string): boolean {
  const c = catalogType.trim().toLowerCase();
  const r = requestedCategory.trim().toLowerCase();
  if (!r || r === 'all') return true;
  if (c === r) return true;
  if ((r === '1-way' || r === '1-way cassette') && c === '1-way cassette') return true;
  if ((r === '2-way' || r === '2-way cassette') && c === '2-way cassette') return true;
  if ((r === '4-way' || r === '4-way cassette') && c === '4-way cassette') return true;
  if (r === 'compact' && c === 'compact') return true;
  if (
    (r === 'concealed ductable' || r === 'ductable') &&
    (c === 'concealed ductable' || c === 'ductable')
  ) {
    return true;
  }
  if ((r === 'tfa' || r === 'fresh air unit') && c === 'fresh air unit') return true;
  if (r === 'dfm' && c === 'dfm') return true;
  if (r === 'hrv' && c === 'hrv') return true;
  if (r === 'vsd' && c === 'vsd') return true;
  if (r === 'vfm' && c === 'vfm') return true;
  if (r === 'high wall' && c === 'high wall') return true;
  return false;
}

export interface IduSearchResult {
  matches: CatalogItem[];
  availableInCategory: CatalogItem[];
  unavailableMessage: string | null;
}

export const UNAVAILABLE_IDU_MESSAGE =
  'Selected IDU capacity/model is not available in the Blue Star catalogue. Please select an available model.';

/**
 * Strictly searches verified Blue Star INDOOR_UNIT catalog items by category, optional model filter,
 * and optional required TR capacity (within toleranceTr). NEVER fabricates models or substitutes
 * unrelated capacities.
 */
export function findMatchingIduModels(
  requestedCategory: string,
  requiredTr: number | null,
  modelFilter = '',
  catalog: CatalogItem[] = VRF_CATALOG,
  toleranceTr = 0.08
): IduSearchResult {
  const allIdus = catalog.filter((item) => item.category === 'INDOOR_UNIT' && item.approved);
  const availableInCategory = allIdus
    .filter((item) => matchIduCategoryType(item.type, requestedCategory))
    .sort((a, b) => a.capacityKw - b.capacityKw);

  const modelTrim = modelFilter.trim().toLowerCase();
  const hasTrFilter = requiredTr !== null && Number.isFinite(requiredTr) && requiredTr > 0;

  let candidates = availableInCategory;
  if (modelTrim) {
    candidates = candidates.filter((item) =>
      item.modelNumber.toLowerCase().includes(modelTrim)
    );
  }
  if (hasTrFilter) {
    candidates = candidates.filter((item) => {
      const itemTr = item.capacityKw / 3.517;
      return Math.abs(itemTr - (requiredTr as number)) <= toleranceTr;
    });
  }

  return {
    matches: candidates,
    availableInCategory,
    unavailableMessage: candidates.length === 0 ? UNAVAILABLE_IDU_MESSAGE : null,
  };
}

export function formatCapacity(capacityKw: number, unit: 'KW' | 'TR'): string {
  if (capacityKw <= 0) return '—';
  if (unit === 'TR') {
    return `${(capacityKw / 3.517).toFixed(2)} TR`;
  }
  return `${capacityKw.toFixed(1)} kW`;
}

export function formatTemperature(tempC: number, unit: 'C' | 'F'): string {
  if (unit === 'F') {
    return `${((tempC * 9) / 5 + 32).toFixed(1)} °F`;
  }
  return `${tempC.toFixed(1)} °C`;
}

export function formatRefrigerant(kg: number, unit: 'Kg' | 'g'): string {
  if (unit === 'g') {
    return `${Math.round(kg * 1000).toLocaleString()} g`;
  }
  return `${kg.toFixed(2)} Kg`;
}

export function formatPipeLength(meters: number, unit: 'm' | 'mm' = 'm'): string {
  if (unit === 'mm') {
    return `${Math.round(meters * 1000).toLocaleString()} mm`;
  }
  return `${meters.toFixed(2)} m`;
}
