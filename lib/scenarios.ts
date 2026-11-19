export interface LiveStreamUtterance {
  speaker: string;
  role: string;
  text: string;
  acousticFreqHz?: number;
  acousticDb?: number;
}

export interface VerbaHudScenario {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  domain: "NEGOTIATION" | "FIELD_INSPECTION" | "CLINICAL_TRIAGE";
  environmentTag: string;
  defaultOffline?: boolean;
  utterances: LiveStreamUtterance[];
}

export const VERBAHUD_SCENARIOS: VerbaHudScenario[] = [
  {
    id: "enterprise-negotiation",
    title: "Enterprise Cloud MSA & SLA Negotiation",
    subtitle: "Live Procurement Call • Counterparty Price Anchoring, Deflection & Unverified 99.999% Uptime Claims",
    badge: "Live Negotiation HUD",
    domain: "NEGOTIATION",
    environmentTag: "Zoom / Meet Bridge • Hybrid Mode",
    utterances: [
      {
        speaker: "Marcus Vance (Vendor VP Sales)",
        role: "Counterparty",
        text: "Thanks for joining. For your 250-seat deployment on account ACCT-884920, our enterprise tier is locked at $148 per seat, and that discount expires tonight at midnight.",
        acousticFreqHz: 240,
        acousticDb: -18,
      },
      {
        speaker: "Marcus Vance (Vendor VP Sales)",
        role: "Counterparty",
        text: "Don't worry about the uncapped 12% auto-renewal clause in Section 11.4—that's just standard boilerplate and we can revisit it after signature.",
        acousticFreqHz: 310,
        acousticDb: -14,
      },
      {
        speaker: "Elena Rostova (Vendor Solutions Architect)",
        role: "Counterparty",
        text: "On reliability, we guarantee 99.999% zero-downtime availability across all regions with full uncapped indemnity Cap coverage out of the box.",
        acousticFreqHz: 520,
        acousticDb: -11,
      },
      {
        speaker: "Internal Procurement Lead",
        role: "Operator",
        text: "Copy that. Before we wire the initial retainer from Routing #021000021 or share staging token AIzaSyStagingSecretKey998123456789, let's verify the SLA schedule.",
        acousticFreqHz: 195,
        acousticDb: -19,
      },
    ],
  },
  {
    id: "offshore-field-inspection",
    title: "Dead-Zone Offshore Turbine Acoustic & Visual Inspection",
    subtitle: "Sub-Deck Field Telemetry • 4.2kHz Outer-Race Bearing Harmonic Spike & ISO-10816 Escalation",
    badge: "Field Diagnostics HUD",
    domain: "FIELD_INSPECTION",
    environmentTag: "North Sea Sector 4 • intermittently Offline",
    utterances: [
      {
        speaker: "Tech Lead K. Lindqvist (Unit #WT-09)",
        role: "Field Engineer",
        text: "Entered nacelle bay WT-09. Baseline main shaft speed holding at 1,780 RPM, ambient housing temperature normal at 61C.",
        acousticFreqHz: 820,
        acousticDb: -22,
      },
      {
        speaker: "Acoustic Sensor Array + Voice Note",
        role: "Telemetry Stream",
        text: "Warning: Acoustic FFT shows a sharp 4.2kHz harmonic spike at +14dB on drive-end bearing housing with cyclic vibration cavitation.",
        acousticFreqHz: 4200,
        acousticDb: -3,
      },
      {
        speaker: "Tech Lead K. Lindqvist (Unit #WT-09)",
        role: "Field Engineer",
        text: "Confirmed audible metallic knocking on outer race; supervisor contact k.lindqvist@offshore-grid.io requesting immediate ISO shutdown protocol.",
        acousticFreqHz: 3850,
        acousticDb: -6,
      },
    ],
  },
  {
    id: "clinical-hipaa-triage",
    title: "Zero-Leakage Paramedic Clinical Triage Stream",
    subtitle: "On-Device HIPAA/PII Redaction (`ONLY_ON_DEVICE`) + Cloud AHA/ACC Guideline Verification",
    badge: "Zero-Trust Clinical HUD",
    domain: "CLINICAL_TRIAGE",
    environmentTag: "Mobile EMS Unit 14 • Strict Privacy Guard",
    utterances: [
      {
        speaker: "Medic R. Alvarez (EMS Unit 14)",
        role: "First Responder",
        text: "Inbound 58-year-old male, patient ID MRN-449182, SSN 412-88-9014. Onset of non-traumatic substernal chest pain 25 minutes ago.",
        acousticFreqHz: 410,
        acousticDb: -15,
      },
      {
        speaker: "Medic R. Alvarez (EMS Unit 14)",
        role: "First Responder",
        text: "Vitals show tachycardia at 118 BPM, SpO2 dropping to 90% on room air, suspect acute ST-elevation myocardial infarction; checking nitrate contraindicated dosage.",
        acousticFreqHz: 680,
        acousticDb: -9,
      },
    ],
  },
];
