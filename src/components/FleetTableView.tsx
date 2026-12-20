import { useMemo, useState } from "react";
import { ArrowUpDown, Download, Plus, Search, X } from "lucide-react";
import { getStatusLabel, getStatusTextColor } from "../lib/fleetEngine";
import type {
  FleetScale,
  HubNode,
  RobotStatus,
  RobotType,
  RobotUnit,
} from "../types/fleet";

interface FleetTableViewProps {
  robots: RobotUnit[];
  hubs: HubNode[];
  onSelectRobot: (robotId: string) => void;
  onAddRobot: (payload: {
    name: string;
    scale: FleetScale;
    type: RobotType;
    hubId: string;
    maxPayloadKg: number;
  }) => void;
}

type SortKey = "name" | "battery" | "motorTempC" | "riskScore" | "payload";

export function FleetTableView({
  robots,
  hubs,
  onSelectRobot,
  onAddRobot,
}: FleetTableViewProps) {
  const [query, setQuery] = useState("");
  const [scaleFilter, setScaleFilter] = useState<"semua" | FleetScale>("semua");
  const [statusFilter, setStatusFilter] = useState<"semua" | RobotStatus>("semua");
  const [sortKey, setSortKey] = useState<SortKey>("riskScore");
  const [sortAsc, setSortAsc] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Form state for adding a new robot
  const [newName, setNewName] = useState("");
  const [newScale, setNewScale] = useState<FleetScale>("besar");
  const [newType, setNewType] = useState<RobotType>("AMR Heavy Pallet");
  const [newHubId, setNewHubId] = useState(hubs[0]?.id || "hub-ckr");
  const [newMaxPayload, setNewMaxPayload] = useState(1200);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return robots
      .filter((r) => {
        if (scaleFilter !== "semua" && r.scale !== scaleFilter) return false;
        if (statusFilter !== "semua" && r.status !== statusFilter) return false;
        if (!q) return true;
        return (
          r.name.toLowerCase().includes(q) ||
          r.id.toLowerCase().includes(q) ||
          r.hubName.toLowerCase().includes(q) ||
          r.type.toLowerCase().includes(q) ||
          r.activeTask.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        let diff = 0;
        if (sortKey === "name") diff = a.name.localeCompare(b.name);
        else if (sortKey === "battery") diff = a.battery - b.battery;
        else if (sortKey === "motorTempC") diff = a.motorTempC - b.motorTempC;
        else if (sortKey === "riskScore") diff = a.riskScore - b.riskScore;
        else if (sortKey === "payload")
          diff = a.payloadKg / a.maxPayloadKg - b.payloadKg / b.maxPayloadKg;
        return sortAsc ? diff : -diff;
      });
  }, [robots, query, scaleFilter, statusFilter, sortKey, sortAsc]);

  function handleSort(key: SortKey) {
    if (sortKey === key) setSortAsc((v) => !v);
    else {
      setSortKey(key);
      setSortAsc(key === "name");
    }
  }

  function handleExportCsv() {
    const headers = [
      "ID",
      "Nama",
      "Skala",
      "Tipe",
      "Hub",
      "Zona",
      "Status",
      "Baterai (%)",
      "Suhu Motor (C)",
      "LiDAR (%)",
      "Muatan (kg)",
      "Kapasitas (kg)",
      "Risiko (0-100)",
      "Tugas Aktif",
    ];
    const rows = filtered.map((r) => [
      r.id,
      r.name,
      r.scale === "besar" ? "Skala Besar" : "Skala Kecil",
      r.type,
      r.hubName,
      r.zoneId,
      getStatusLabel(r.status),
      Math.round(r.battery),
      r.motorTempC.toFixed(1),
      r.lidarConfidence,
      r.payloadKg,
      r.maxPayloadKg,
      r.riskScore,
      `"${r.activeTask.replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `armada-kinetika-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function handleSubmitNewRobot(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddRobot({
      name: newName.trim(),
      scale: newScale,
      type: newType,
      hubId: newHubId,
      maxPayloadKg: Math.max(10, Number(newMaxPayload) || 35),
    });
    setNewName("");
    setAddModalOpen(false);
  }

  function handleScaleChange(nextScale: FleetScale) {
    setNewScale(nextScale);
    if (nextScale === "kecil") {
      setNewType("Kurir Roda Mikro");
      setNewMaxPayload(35);
    } else {
      setNewType("AMR Heavy Pallet");
      setNewMaxPayload(1200);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Manajemen Unit Armada
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {filtered.length} dari {robots.length} unit ditampilkan · Klik baris untuk membuka inspeksi telemetri lengkap.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4 shrink-0" />
            Unduh CSV
          </button>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 px-4 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4 shrink-0" />
            Tambah Unit
          </button>
        </div>
      </div>

      {/* Filters toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama unit, ID, hub, atau tugas aktif..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            {(
              [
                { id: "semua", label: "Semua Skala" },
                { id: "besar", label: "Skala Besar" },
                { id: "kecil", label: "Skala Kecil" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setScaleFilter(opt.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  scaleFilter === opt.id
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter status unit"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "semua" | RobotStatus)
            }
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-blue-600 focus:outline-none"
          >
            <option value="semua">Semua Status</option>
            <option value="aktif">Aktif</option>
            <option value="waspada">Waspada</option>
            <option value="terkendala">Terkendala</option>
            <option value="mengisi">Mengisi Daya</option>
            <option value="siaga">Siaga</option>
          </select>
        </div>
      </div>

      {/* High-density table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort("name")}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
                  >
                    Unit & Kelas
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Lokasi Hub / Zona</th>
                <th className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("battery")}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
                  >
                    Baterai
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("motorTempC")}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
                  >
                    Suhu Motor
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("payload")}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
                  >
                    Muatan
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("riskScore")}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
                  >
                    Skor Risiko
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3">Tugas Aktif</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    Tidak ada unit yang cocok dengan filter saat ini.{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
                        setScaleFilter("semua");
                        setStatusFilter("semua");
                      }}
                      className="text-blue-700 dark:text-blue-400 font-medium hover:underline ml-1"
                    >
                      Reset Filter
                    </button>
                  </td>
                </tr>
              ) : (
                filtered.map((robot) => {
                  const loadPct = Math.round(
                    (robot.payloadKg / Math.max(1, robot.maxPayloadKg)) * 100,
                  );
                  return (
                    <tr
                      key={robot.id}
                      onClick={() => onSelectRobot(robot.id)}
                      className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {robot.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono">{robot.id}</span> ·{" "}
                          {robot.scale === "besar" ? "Besar" : "Kecil"} · {robot.type}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${getStatusTextColor(
                            robot.status,
                          )}`}
                        >
                          {getStatusLabel(robot.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="text-slate-900 dark:text-slate-100 text-xs font-medium">
                          {robot.hubName}
                        </div>
                        <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {robot.zoneId} · {robot.lidarConfidence}% LiDAR
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        <span
                          className={
                            robot.battery < 30
                              ? "font-semibold text-red-700 dark:text-red-400"
                              : "text-slate-900 dark:text-slate-100"
                          }
                        >
                          {Math.round(robot.battery)}%
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        <span
                          className={
                            robot.motorTempC >= 64
                              ? "font-semibold text-red-700 dark:text-red-400"
                              : robot.motorTempC >= 55
                                ? "font-semibold text-amber-700 dark:text-amber-400"
                                : "text-slate-900 dark:text-slate-100"
                          }
                        >
                          {robot.motorTempC.toFixed(1)}°C
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {loadPct}%
                        <span className="text-slate-400 ml-1">
                          ({robot.payloadKg} kg)
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        <span
                          className={
                            robot.riskScore >= 70
                              ? "font-semibold text-red-700 dark:text-red-400"
                              : robot.riskScore >= 46
                                ? "font-semibold text-amber-700 dark:text-amber-400"
                                : "text-slate-700 dark:text-slate-300"
                          }
                        >
                          {robot.riskScore}/100
                        </span>
                      </td>
                      <td className="px-4 py-3 max-w-[220px]">
                        <p className="truncate text-xs text-slate-700 dark:text-slate-300">
                          {robot.activeTask}
                        </p>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Unit Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setAddModalOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Daftarkan Unit Robot Baru
              </h2>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                aria-label="Tutup dialog"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitNewRobot} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Nama Panggilan Unit
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Misalnya: Atlas-14 atau Lincah-09"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Skala Armada
                  </label>
                  <select
                    value={newScale}
                    onChange={(e) =>
                      handleScaleChange(e.target.value as FleetScale)
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="besar">Skala Besar</option>
                    <option value="kecil">Skala Kecil</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Kapasitas Muatan (kg)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={5000}
                    value={newMaxPayload}
                    onChange={(e) => setNewMaxPayload(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Tipe Perangkat
                </label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as RobotType)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                >
                  <option value="AMR Heavy Pallet">AMR Heavy Pallet</option>
                  <option value="Forklift Otonom">Forklift Otonom</option>
                  <option value="AGV Tow Tug">AGV Tow Tug</option>
                  <option value="Kurir Roda Mikro">Kurir Roda Mikro</option>
                  <option value="Bot Picking Rak">Bot Picking Rak</option>
                  <option value="Robot Barista Kios">Robot Barista Kios</option>
                  <option value="Table Runner UMKM">Table Runner UMKM</option>
                  <option value="Rover Agritech">Rover Agritech</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Hub Penempatan Awal
                </label>
                <select
                  value={newHubId}
                  onChange={(e) => setNewHubId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                >
                  {hubs.map((hub) => (
                    <option key={hub.id} value={hub.id}>
                      {hub.name} ({hub.region})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-700 hover:bg-blue-800 px-4 py-2 text-xs font-medium text-white"
                >
                  Simpan Unit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
