export type FleetScale = "besar" | "kecil";

export type RobotType =
  | "AMR Heavy Pallet"
  | "Forklift Otonom"
  | "AGV Tow Tug"
  | "Kurir Roda Mikro"
  | "Bot Picking Rak"
  | "Robot Barista Kios"
  | "Table Runner UMKM"
  | "Rover Agritech";

export type RobotStatus =
  | "aktif"
  | "mengisi"
  | "waspada"
  | "terkendala"
  | "siaga";

export type ZoneId = "Z-A" | "Z-B" | "Z-C" | "Z-D" | "Z-CHG";

export type NavView =
  | "overview"
  | "fleet"
  | "analytics"
  | "predictions"
  | "operations"
  | "blueprints"
  | "sdgs";

export type MitigationActionType =
  | "reroute_congestion"
  | "cool_and_charge"
  | "calibrate_lidar"
  | "rebalance_tasks"
  | "slow_zone";

export interface RobotUnit {
  id: string;
  name: string;
  scale: FleetScale;
  type: RobotType;
  hubId: string;
  hubName: string;
  zoneId: ZoneId;
  status: RobotStatus;
  x: number; // 0-100 spatial map coordinate
  y: number; // 0-100 spatial map coordinate
  targetX: number;
  targetY: number;
  headingDeg: number;
  battery: number; // 0-100 %
  motorTempC: number; // °C
  lidarConfidence: number; // 0-100 %
  payloadKg: number;
  maxPayloadKg: number;
  speedMs: number;
  latencyMs: number;
  riskScore: number; // 0-100
  cyclesCompleted: number;
  activeTask: string;
  taskProgress: number; // 0-100
  anomalyTag: string | null;
  firmware: string;
  tempHistory: number[];
  batteryHistory: number[];
  imageUrl: string;
}

export interface HubNode {
  id: string;
  name: string;
  region: string;
  scale: FleetScale;
  capacityUnits: number;
  chargingBays: number;
  occupiedBays: number;
  slaTarget: number;
  uptimePercent: number;
  avgThroughputPerHour: number;
}

export interface SpatialZone {
  id: ZoneId;
  name: string;
  shortLabel: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: "storage" | "corridor" | "dock" | "micro" | "charging";
  congestionLevel: number; // 0-100
}

export interface MissionItem {
  id: string;
  title: string;
  scale: FleetScale;
  hubName: string;
  origin: string;
  destination: string;
  assignedRobotId: string;
  assignedRobotName: string;
  priority: "tinggi" | "normal" | "rendah";
  status: "berjalan" | "antre" | "selesai" | "ditunda";
  progress: number;
  etaMinutes: number;
  payloadKg: number;
  createdAt: string;
}

export interface DisruptionPrediction {
  id: string;
  title: string;
  severity: "kritis" | "tinggi" | "sedang";
  probability: number;
  etaMinutes: number;
  category: string;
  affectedHub: string;
  affectedZone: string;
  targetUnitIds: string[];
  rootCause: string;
  autonomousAction: string;
  actionType: MitigationActionType;
  expectedImpact: string;
  applied?: boolean;
  source?: "ai" | "detektor";
}

export interface AiAnalysisResponse {
  generatedAt: string;
  model: string;
  executiveSummary: string;
  overallRiskLevel: string;
  estimatedDowntimeMinutesSaved: number;
  predictions: DisruptionPrediction[];
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: string;
  target: string;
  result: string;
  actor: "Operator" | "Mesin Prediksi" | "Sistem Cloud";
}

export interface TelemetryPoint {
  time: string;
  throughput: number;
  forecast: number;
  upperBand: number;
  lowerBand: number;
  avgBattery: number;
  avgTemp: number;
  riskIndex: number;
  largeScaleActive: number;
  smallScaleActive: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
}

export type AssistantMood = "nominal" | "fokus" | "waspada" | "siaga";

export type AssistantActionType =
  | "navigate"
  | "filter_scale"
  | "charge_unit"
  | "reroute_unit"
  | "calibrate_unit"
  | "inspect_unit"
  | "mitigate_all"
  | "run_prediction"
  | "inject_fault"
  | "toggle_simulation";

export interface AssistantAction {
  type: AssistantActionType;
  label: string;
  targetId?: string;
  view?: NavView;
  scale?: "semua" | FleetScale;
  fault?: "congestion" | "overheat" | "lidar";
  executed?: boolean;
}

export interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
  mood?: AssistantMood;
  actions?: AssistantAction[];
}

export type AudioAlertPreset = "chime" | "pulse" | "siren" | "custom";

export interface AudioAlertSettings {
  enabled: boolean;
  volume: number; // 0 - 100
  preset: AudioAlertPreset;
  riskThreshold: number; // 45 - 95
  cooldownSeconds: number; // 5 - 60
  notifyOnCritical: boolean;
  notifyOnRiskSpike: boolean;
  customAudioName: string | null;
  customAudioDataUrl: string | null;
}
