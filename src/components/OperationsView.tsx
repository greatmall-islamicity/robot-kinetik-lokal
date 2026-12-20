import { useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { MEDIA_ASSETS } from "../lib/fleetData";
import type {
  FleetScale,
  HubNode,
  MissionItem,
  RobotUnit,
} from "../types/fleet";

interface OperationsViewProps {
  hubs: HubNode[];
  robots: RobotUnit[];
  missions: MissionItem[];
  onCreateMission: (mission: {
    title: string;
    scale: FleetScale;
    origin: string;
    destination: string;
    assignedRobotId: string;
    priority: "tinggi" | "normal" | "rendah";
    payloadKg: number;
  }) => void;
  onCompleteMission: (missionId: string) => void;
}

const HARDWARE_CLASSES = [
  {
    name: "AMR Heavy Pallet",
    scale: "Skala Besar",
    payload: "1.200 kg",
    endurance: "10 jam / pengisian",
    desc: "Pengangkutan palet industri antar zona penyimpanan dan dermaga muat dengan navigasi LiDAR 3D.",
    image: MEDIA_ASSETS.amrHeavyPallet,
  },
  {
    name: "Forklift Otonom",
    scale: "Skala Besar",
    payload: "1.500 kg",
    endurance: "8,5 jam / pengisian",
    desc: "Penumpukan rak tinggi presisi untuk mega gudang, pelabuhan kontainer, dan pusat distribusi nasional.",
    image: MEDIA_ASSETS.autonomousForklift,
  },
  {
    name: "Kurir Roda Mikro & Picking",
    scale: "Skala Kecil",
    payload: "25–35 kg",
    endurance: "12 jam / pengisian",
    desc: "Distribusi kilat dark store, pengambilan SKU rapat, dan pengantaran last-mile kawasan perkotaan.",
    image: MEDIA_ASSETS.microDeliveryBot,
  },
];

export function OperationsView({
  hubs,
  robots,
  missions,
  onCreateMission,
  onCompleteMission,
}: OperationsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [scale, setScale] = useState<FleetScale>("besar");
  const [origin, setOrigin] = useState("Zona A · Rak Utama");
  const [destination, setDestination] = useState("Zona C · Dermaga 2");
  const [priority, setPriority] = useState<"tinggi" | "normal" | "rendah">("normal");
  const [payloadKg, setPayloadKg] = useState(450);

  const matchingRobots = robots.filter((r) => r.scale === scale);
  const [selectedRobotId, setSelectedRobotId] = useState(
    matchingRobots[0]?.id || robots[0]?.id || "",
  );

  function handleScaleSwitch(next: FleetScale) {
    setScale(next);
    const list = robots.filter((r) => r.scale === next);
    if (list[0]) setSelectedRobotId(list[0].id);
    setPayloadKg(next === "kecil" ? 20 : 600);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !selectedRobotId) return;
    onCreateMission({
      title: title.trim(),
      scale,
      origin: origin.trim(),
      destination: destination.trim(),
      assignedRobotId: selectedRobotId,
      priority,
      payloadKg: Math.max(1, Number(payloadKg) || 10),
    });
    setTitle("");
    setModalOpen(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Penugasan & Infrastruktur Hub
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Orkestrasi misi lintas skala armada dan pemantauan kapasitas simpul cloud regional.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 px-4 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4 shrink-0" />
          Buat Misi Baru
        </button>
      </div>

      {/* Mission Queue */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Antrean Misi Logistik ({missions.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="px-5 py-3">Misi & Rute</th>
                <th className="px-5 py-3">Unit Ditugaskan</th>
                <th className="px-5 py-3">Prioritas</th>
                <th className="px-5 py-3 text-right">Muatan</th>
                <th className="px-5 py-3">Progres</th>
                <th className="px-5 py-3 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {missions.map((m) => (
                <tr key={m.id}>
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {m.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono">{m.id}</span> · {m.origin} →{" "}
                      {m.destination}
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-xs">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {m.assignedRobotName}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400">
                      {m.hubName}
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-xs font-medium capitalize">
                    <span
                      className={
                        m.priority === "tinggi"
                          ? "text-amber-700 dark:text-amber-400"
                          : "text-slate-600 dark:text-slate-400"
                      }
                    >
                      {m.priority}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                    {m.payloadKg} kg
                  </td>
                  <td className="px-5 py-3.5 w-44">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
                      <span className="capitalize">{m.status}</span>
                      <span className="font-mono tabular-nums">{m.progress}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          m.status === "selesai"
                            ? "bg-emerald-600"
                            : "bg-blue-600"
                        }`}
                        style={{ width: `${m.progress}%` }}
                      />
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    {m.status === "selesai" ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        <Check className="h-3.5 w-3.5" />
                        Tuntas
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onCompleteMission(m.id)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                      >
                        Tandai Selesai
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Regional Cloud Hubs */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Simpul Hub Logistik Terkelola
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[720px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="px-5 py-3">Nama Hub & Wilayah</th>
                <th className="px-5 py-3">Kategori</th>
                <th className="px-5 py-3 text-right">Kapasitas Unit</th>
                <th className="px-5 py-3 text-right">Teluk Pengisi Daya</th>
                <th className="px-5 py-3 text-right">Target SLA</th>
                <th className="px-5 py-3 text-right">Throughput / Jam</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {hubs.map((hub) => {
                const liveCount = robots.filter((r) => r.hubId === hub.id).length;
                return (
                  <tr key={hub.id}>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {hub.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {hub.region}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-700 dark:text-slate-300">
                      {hub.scale === "besar" ? "Skala Besar" : "Skala Kecil"}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100">
                      {liveCount} / {hub.capacityUnits}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                      {hub.occupiedBays} / {hub.chargingBays} terpakai
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-emerald-700 dark:text-emerald-400">
                      {hub.slaTarget.toFixed(1)}%
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100">
                      {hub.avgThroughputPerHour} tugas
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Hardware showcase */}
      <div className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Katalog Kelas Perangkat Keras Otonom
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {HARDWARE_CLASSES.map((hw) => (
            <article
              key={hw.name}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <img
                  src={hw.image}
                  alt={hw.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {hw.scale} · {hw.payload} · {hw.endurance}
                  </p>
                  <h3 className="mt-1 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    {hw.name}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {hw.desc}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* New Mission Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setModalOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Buat Misi Logistik Baru
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup dialog"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Nama Misi
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Misalnya: Transfer Palet Ekspres Dermaga 4"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Skala Armada
                  </label>
                  <select
                    value={scale}
                    onChange={(e) =>
                      handleScaleSwitch(e.target.value as FleetScale)
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="besar">Skala Besar</option>
                    <option value="kecil">Skala Kecil</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Prioritas
                  </label>
                  <select
                    value={priority}
                    onChange={(e) =>
                      setPriority(
                        e.target.value as "tinggi" | "normal" | "rendah",
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="tinggi">Tinggi</option>
                    <option value="normal">Normal</option>
                    <option value="rendah">Rendah</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Titik Asal
                  </label>
                  <input
                    type="text"
                    required
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Titik Tujuan
                  </label>
                  <input
                    type="text"
                    required
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Unit Pelaksana
                  </label>
                  <select
                    value={selectedRobotId}
                    onChange={(e) => setSelectedRobotId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                  >
                    {matchingRobots.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.id})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Estimasi Beban (kg)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={payloadKg}
                    onChange={(e) => setPayloadKg(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-700 hover:bg-blue-800 px-4 py-2 text-xs font-medium text-white"
                >
                  Tugaskan Misi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
