export type FastenerIntegrityState =
  | "VERIFIED_NOMINAL"
  | "MISSING_RETENTION_BOLT"
  | "MISSING_COTTER_PIN"
  | "UNDER_TORQUED"
  | "STRUCTURAL_FRACTURE";

export interface HardwareFastenerNode {
  id: string;
  code: string;
  label: string;
  partNumber: string;
  /** Canvas normalized coordinates (0..100) */
  xPct: number;
  yPct: number;
  boltInstalled: boolean;
  castleNutInstalled: boolean;
  cotterPinInstalled: boolean;
  currentTorqueFtLbs: number;
  targetTorqueFtLbs: number;
  hasStructuralCrack: boolean;
  faaReference: string;
}

export interface HardwareBlueprint {
  id: string;
  title: string;
  subtitle: string;
  airframeOrSystem: string;
  directiveCode: string;
  hangarEnvironment: string;
  realWorldIncidentSummary: string;
  defaultMechanicNote: string;
  nodes: HardwareFastenerNode[];
}

export function computeNodeState(
  node: HardwareFastenerNode,
  minTorqueThreshold?: number
): FastenerIntegrityState {
  if (node.hasStructuralCrack) return "STRUCTURAL_FRACTURE";
  if (!node.boltInstalled) return "MISSING_RETENTION_BOLT";
  const reqTorque = minTorqueThreshold ?? node.targetTorqueFtLbs;
  if (node.currentTorqueFtLbs < reqTorque * 0.92) return "UNDER_TORQUED";
  if (!node.cotterPinInstalled || !node.castleNutInstalled)
    return "MISSING_COTTER_PIN";
  return "VERIFIED_NOMINAL";
}

export const TORQRA_BLUEPRINTS: HardwareBlueprint[] = [
  {
    id: "b737-med-door-plug",
    title: "Boeing 737-9 Mid-Cabin Exit Door Plug (MED Plug)",
    subtitle:
      "4 Vertical Arrestor & Guide Track Retaining Bolts + Castellated Nuts + Split Cotter Pins",
    airframeOrSystem: "B737-9 Fuselage Station STA 727 • Left Aft MED Plug",
    directiveCode: "FAA AD 2024-02-51",
    hangarEnvironment: "Shielded Aluminum Fuselage Bay (0-Bar Wi-Fi Dead Zone)",
    realWorldIncidentSummary:
      "Inspired by the Jan 2024 mid-air door-plug blowout at 16,000 ft caused by 4 retaining bolts and cotter pins left uninstalled during hangar reassembly without point-of-work visual verification.",
    defaultMechanicNote:
      "Inspector A&P-449182 (SSN 412-88-9014) scanning Tail #N7379A (ITAR-994810) aft MED door plug upper/lower guide fittings prior to fuselage closing.",
    nodes: [
      {
        id: "node_ul_01",
        code: "UL-01",
        label: "Upper-Left Vertical Arrestor Bolt",
        partNumber: "BACB30NM6K14",
        xPct: 26,
        yPct: 25,
        boltInstalled: true,
        castleNutInstalled: true,
        cotterPinInstalled: true,
        currentTorqueFtLbs: 46.0,
        targetTorqueFtLbs: 45.0,
        hasStructuralCrack: false,
        faaReference: "FAA AD 2024-02-51 Para (g)(1) • Upper Forward Guide Track",
      },
      {
        id: "node_ur_02",
        code: "UR-02",
        label: "Upper-Right Guide Fitting Retaining Bolt",
        partNumber: "BACB30NM6K14",
        xPct: 74,
        yPct: 25,
        boltInstalled: false,
        castleNutInstalled: false,
        cotterPinInstalled: false,
        currentTorqueFtLbs: 0.0,
        targetTorqueFtLbs: 45.0,
        hasStructuralCrack: false,
        faaReference: "FAA AD 2024-02-51 Para (g)(2) • CRITICAL MISSING BOLT",
      },
      {
        id: "node_ll_03",
        code: "LL-03",
        label: "Lower-Left Hinge Guide Retaining Bolt",
        partNumber: "BACB30NM6K16",
        xPct: 26,
        yPct: 74,
        boltInstalled: true,
        castleNutInstalled: true,
        cotterPinInstalled: false,
        currentTorqueFtLbs: 18.5,
        targetTorqueFtLbs: 45.0,
        hasStructuralCrack: false,
        faaReference: "FAA AD 2024-02-51 Para (g)(3) • Cotter Pin & Torque Deficit",
      },
      {
        id: "node_lr_04",
        code: "LR-04",
        label: "Lower-Right Hinge Arrestor Pad Bolt",
        partNumber: "BACB30NM6K16",
        xPct: 74,
        yPct: 74,
        boltInstalled: true,
        castleNutInstalled: true,
        cotterPinInstalled: true,
        currentTorqueFtLbs: 45.5,
        targetTorqueFtLbs: 45.0,
        hasStructuralCrack: false,
        faaReference: "FAA AD 2024-02-51 Para (g)(4) • Lower Aft Hinge Fitting",
      },
      {
        id: "node_track_05",
        code: "PAD-05",
        label: "Center Pressure Seal & Stop Pad Fitting",
        partNumber: "65C38912-44",
        xPct: 50,
        yPct: 50,
        boltInstalled: true,
        castleNutInstalled: true,
        cotterPinInstalled: true,
        currentTorqueFtLbs: 45.0,
        targetTorqueFtLbs: 45.0,
        hasStructuralCrack: false,
        faaReference: "Boeing AMM 52-31-00 • Mid-Cabin Plug Pressure Stop Pad",
      },
    ],
  },
  {
    id: "avionics-fcc-harness",
    title: "Flight-Control Computer (FCC) Avionics Bay & Lockwire Harness",
    subtitle:
      "MIL-DTL-38999 Circular Cannon Plugs, 400Hz Bus Lugs & Safety Lockwire Verification",
    airframeOrSystem: "E/E Equipment Bay Forward Sub-Deck • IPC-A-610 Class 3",
    directiveCode: "FAA AD 2025-08-19",
    hangarEnvironment: "Avionics Sub-Floor Vault (RF-Shielded Compartment)",
    realWorldIncidentSummary:
      "Prevents unseated fly-by-wire cannon plugs and missing 0.032-inch safety lockwire in below-deck avionics bays where cloud video streaming is blocked.",
    defaultMechanicNote:
      "Lead Avionics Tech A&P-882104 verifying FCC-A bus bar torque and MIL-DTL-38999 lockwire under badge ITAR-773190.",
    nodes: [
      {
        id: "node_fcc_j1",
        code: "J1-BUS",
        label: "Primary Fly-By-Wire Cannon Plug J1",
        partNumber: "D38999/26WJ35PN",
        xPct: 28,
        yPct: 32,
        boltInstalled: true,
        castleNutInstalled: true,
        cotterPinInstalled: true,
        currentTorqueFtLbs: 45.0,
        targetTorqueFtLbs: 45.0,
        hasStructuralCrack: false,
        faaReference: "IPC-A-610 Class 3 • Positive Red-Band Coupling Lock",
      },
      {
        id: "node_fcc_j2",
        code: "J2-AUX",
        label: "Redundant Actuator Feed Connector J2",
        partNumber: "D38999/26WJ35SN",
        xPct: 72,
        yPct: 32,
        boltInstalled: true,
        castleNutInstalled: true,
        cotterPinInstalled: false,
        currentTorqueFtLbs: 22.0,
        targetTorqueFtLbs: 45.0,
        hasStructuralCrack: false,
        faaReference: "NASM33540 • Missing 0.032 Stainless Safety Lockwire",
      },
      {
        id: "node_fcc_gnd",
        code: "GND-03",
        label: "400Hz AC Grounding Stud & Castle Lug",
        partNumber: "MS21043-4",
        xPct: 50,
        yPct: 70,
        boltInstalled: false,
        castleNutInstalled: false,
        cotterPinInstalled: false,
        currentTorqueFtLbs: 0.0,
        targetTorqueFtLbs: 45.0,
        hasStructuralCrack: false,
        faaReference: "FAA AC 43.13-1B Ch 11 • Bonding & Grounding Terminal",
      },
    ],
  },
  {
    id: "leap-1b-fuel-manifold",
    title: "CFM LEAP-1B High-Pressure Fuel Manifold & Case Flange",
    subtitle:
      "High-Pressure Fuel Nozzle B-Nuts, Retention Lock-Plates & Thermal Flange Bolts",
    airframeOrSystem: "CFM LEAP-1B Nacelle Core • High-Pressure Compressor Case",
    directiveCode: "FAA AD 2025-11-04",
    hangarEnvironment: "Engine Test Cell #4 (Acoustic & RF Shielded Concrete Bunker)",
    realWorldIncidentSummary:
      "Prevents high-pressure fuel manifold leaks and engine nacelle fires caused by under-torqued B-nut couplings and missing retention lock-plates.",
    defaultMechanicNote:
      "Propulsion Inspector A&P-331098 auditing LEAP-1B serial ITAR-551902 fuel nozzle manifold B-nuts.",
    nodes: [
      {
        id: "node_eng_b1",
        code: "BNUT-01",
        label: "Fuel Nozzle #1 High-Pressure B-Nut",
        partNumber: "CFM-362-091-801",
        xPct: 30,
        yPct: 35,
        boltInstalled: true,
        castleNutInstalled: true,
        cotterPinInstalled: true,
        currentTorqueFtLbs: 46.5,
        targetTorqueFtLbs: 45.0,
        hasStructuralCrack: false,
        faaReference: "FAA AD 2025-11-04 • Fuel Manifold B-Nut Lockwire Verified",
      },
      {
        id: "node_eng_b2",
        code: "BNUT-02",
        label: "Fuel Nozzle #2 High-Pressure B-Nut",
        partNumber: "CFM-362-091-801",
        xPct: 70,
        yPct: 35,
        boltInstalled: true,
        castleNutInstalled: true,
        cotterPinInstalled: false,
        currentTorqueFtLbs: 19.0,
        targetTorqueFtLbs: 45.0,
        hasStructuralCrack: false,
        faaReference: "FAA AD 2025-11-04 • Under-Torqued Fuel Coupling Risk",
      },
      {
        id: "node_eng_fl3",
        code: "FLG-03",
        label: "Aft Case Split-Line Flange Retaining Bolt",
        partNumber: "ASNA2531-6",
        xPct: 50,
        yPct: 72,
        boltInstalled: true,
        castleNutInstalled: true,
        cotterPinInstalled: true,
        currentTorqueFtLbs: 45.0,
        targetTorqueFtLbs: 45.0,
        hasStructuralCrack: true,
        faaReference: "CFM ESM 72-31-00 • High-Cycle Fatigue Micro-Fracture Alert",
      },
    ],
  },
];
