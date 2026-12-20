import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function getApiErrorDetails(err: unknown) {
  const message =
    err instanceof Error ? err.message : "Terjadi kesalahan pada layanan AI.";
  const statusMatch =
    typeof err === "object" && err !== null && "status" in err
      ? Number((err as { status?: unknown }).status)
      : 500;
  const status =
    Number.isFinite(statusMatch) && statusMatch >= 400 && statusMatch < 600
      ? statusMatch
      : 500;

  if (
    message.includes("API_KEY_INVALID") ||
    message.includes("PERMISSION_DENIED") ||
    status === 403
  ) {
    return {
      status: 403,
      error:
        "Kunci API Gemini tidak valid atau belum memiliki akses. Periksa pengaturan di panel Settings > Secrets.",
    };
  }
  if (message.includes("RESOURCE_EXHAUSTED") || status === 429) {
    return {
      status: 429,
      error:
        "Kuota API Gemini sedang penuh. Tunggu beberapa saat atau gunakan kunci API dengan kuota lebih tinggi di panel Settings > Secrets.",
    };
  }
  return { status, error: message };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post("/api/ai/predict-disruptions", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "Kunci API Gemini belum dikonfigurasi pada server. Pastikan GEMINI_API_KEY tersedia di panel Settings > Secrets.",
      });
      return;
    }

    const { snapshot, focusScale } = req.body ?? {};
    if (!snapshot || !Array.isArray(snapshot.robots)) {
      res.status(400).json({ error: "Data telemetri armada tidak valid." });
      return;
    }

    const compactRobots = snapshot.robots.slice(0, 28).map((r: any) => ({
      id: r.id,
      name: r.name,
      scale: r.scale,
      type: r.type,
      hub: r.hubName,
      zone: r.zoneId,
      status: r.status,
      battery: r.battery,
      motorTempC: r.motorTempC,
      lidarConfidence: r.lidarConfidence,
      loadPercent: Math.round((r.payloadKg / Math.max(1, r.maxPayloadKg)) * 100),
      speedMs: r.speedMs,
      latencyMs: r.latencyMs,
      riskScore: r.riskScore,
      anomalyTag: r.anomalyTag,
    }));

    const summaryPrompt = `Anda adalah mesin prediksi gangguan otonom untuk platform infrastruktur cloud armada robot logistik Kinetika Cloud.
Analisis data telemetri armada real-time berikut (cakupan fokus: ${focusScale || "Semua Armada"}).

Ringkasan armada:
- Waktu snapshot: ${snapshot.timestamp || new Date().toISOString()}
- Total unit: ${snapshot.totalUnits ?? compactRobots.length}
- Rata-rata baterai: ${snapshot.avgBattery ?? "-"}%
- SLA Ketepatan Waktu: ${snapshot.slaRate ?? "-"}%
- Insiden/Anomali aktif: ${JSON.stringify(snapshot.activeHotspots ?? [])}

Data unit robot (prioritas anomali & sampel):
${JSON.stringify(compactRobots)}

Hasilkan 3 hingga 5 prediksi gangguan mandiri yang paling relevan, realistis, berbasis angka aktual dari telemetri di atas, dan sertakan rekomendasi tindakan mitigasi otomatis yang dapat langsung diterapkan operator.
Gunakan Bahasa Indonesia yang ringkas, profesional, dan langsung pada inti teknis operasional.
Untuk actionType gunakan salah satu dari: "reroute_congestion", "cool_and_charge", "calibrate_lidar", "rebalance_tasks", "slow_zone".
Untuk severity gunakan salah satu dari: "kritis", "tinggi", "sedang".
Untuk targetUnitIds cantumkan array ID unit aktual dari data di atas yang paling terdampak.`;

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: summaryPrompt,
        system_instruction:
          "Kembalikan respons JSON terstruktur sesuai skema tanpa markdown tambahan. Seluruh nilai teks wajib dalam Bahasa Indonesia profesional.",
        generation_config: {
          thinking_level: "low",
        },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              executiveSummary: {
                type: "string",
                description:
                  "Ringkasan eksekutif 1-2 kalimat mengenai kondisi risiko armada saat ini.",
              },
              overallRiskLevel: {
                type: "string",
                description: "Salah satu: rendah, sedang, tinggi, kritis",
              },
              estimatedDowntimeMinutesSaved: {
                type: "integer",
                description:
                  "Estimasi menit downtime yang dapat dicegah jika seluruh mitigasi diterapkan.",
              },
              predictions: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    title: { type: "string" },
                    severity: { type: "string" },
                    probability: { type: "integer" },
                    etaMinutes: { type: "integer" },
                    category: { type: "string" },
                    affectedHub: { type: "string" },
                    affectedZone: { type: "string" },
                    targetUnitIds: {
                      type: "array",
                      items: { type: "string" },
                    },
                    rootCause: { type: "string" },
                    autonomousAction: { type: "string" },
                    actionType: { type: "string" },
                    expectedImpact: { type: "string" },
                  },
                  required: [
                    "id",
                    "title",
                    "severity",
                    "probability",
                    "etaMinutes",
                    "category",
                    "affectedHub",
                    "affectedZone",
                    "targetUnitIds",
                    "rootCause",
                    "autonomousAction",
                    "actionType",
                    "expectedImpact",
                  ],
                },
              },
            },
            required: [
              "executiveSummary",
              "overallRiskLevel",
              "estimatedDowntimeMinutesSaved",
              "predictions",
            ],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({
          error: "Model AI tidak mengembalikan keluaran prediksi.",
        });
        return;
      }

      const parsed = JSON.parse(raw);
      res.json({
        generatedAt: new Date().toISOString(),
        model: "gemini-helium",
        ...parsed,
      });
    } catch (err) {
      const details = getApiErrorDetails(err);
      res.status(details.status).json({ error: details.error });
    }
  });

  app.post("/api/ai/ask", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "Kunci API Gemini belum dikonfigurasi pada server. Pastikan GEMINI_API_KEY tersedia di panel Settings > Secrets.",
      });
      return;
    }

    const { question, context, history } = req.body ?? {};
    if (typeof question !== "string" || !question.trim()) {
      res.status(400).json({ error: "Pertanyaan tidak boleh kosong." });
      return;
    }

    const contextSummary = context ? JSON.stringify(context) : "{}";
    const historyText = Array.isArray(history)
      ? history
          .slice(-6)
          .map(
            (m: { role?: string; text?: string }) =>
              `${m.role === "user" ? "Operator" : "Kinetika AI"}: ${m.text ?? ""}`,
          )
          .join("\n")
      : "";

    const prompt = `Konteks telemetri armada saat ini (JSON ringkas):
${contextSummary}

${historyText ? `Riwayat percakapan singkat:\n${historyText}\n\n` : ""}Pertanyaan Operator: ${question.trim()}`;

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: prompt,
        system_instruction:
          "Anda adalah Konsultan Operasi AI Kinetika Cloud untuk manajemen armada robot logistik otonom skala besar dan skala kecil. Jawab dalam Bahasa Indonesia yang jelas, presisi, analitis, dan ringkas (maksimal 2-4 paragraf pendek atau poin ringkas). Gunakan angka aktual dari konteks telemetri bila tersedia dan hindari jargon berlebihan.",
        generation_config: {
          thinking_level: "low",
        },
        store: false,
      });

      const answer = interaction.output_text?.trim();
      if (!answer) {
        res.status(502).json({
          error: "Model AI tidak mengembalikan jawaban.",
        });
        return;
      }

      res.json({
        answer,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      const details = getApiErrorDetails(err);
      res.status(details.status).json({ error: details.error });
    }
  });

  app.post("/api/ai/assistant", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "Kunci API Gemini belum dikonfigurasi pada server. Pastikan GEMINI_API_KEY tersedia di panel Settings > Secrets.",
      });
      return;
    }

    const { message, context, history } = req.body ?? {};
    if (typeof message !== "string" || !message.trim()) {
      res.status(400).json({ error: "Pesan tidak boleh kosong." });
      return;
    }

    const historyText = Array.isArray(history)
      ? history
          .slice(-6)
          .map(
            (m: { role?: string; text?: string }) =>
              `${m.role === "user" ? "Operator" : "Asisten Robot"}: ${m.text ?? ""}`,
          )
          .join("\n")
      : "";

    const prompt = `Anda adalah Virtual Assistant Robot Kinetika Cloud, asisten operasional robotik cerdas yang terintegrasi langsung dengan platform manajemen armada logistik otonom skala besar dan skala kecil.

Telemetri armada langsung saat ini (JSON):
${JSON.stringify(context ?? {})}

${historyText ? `Riwayat percakapan singkat:\n${historyText}\n\n` : ""}Perintah / Pertanyaan Operator: "${message.trim()}"

Panduan perilaku:
1. Jawab dalam Bahasa Indonesia yang ramah, ringkas, tegas, dan akurat menggunakan angka nyata dari telemetri di atas.
2. Jika operator meminta tindakan operasional (contoh: membuka halaman tertentu, memfilter skala besar/kecil, mengirim unit ke pengisi daya, mengalihkan rute, kalibrasi LiDAR, inspeksi unit, menjalankan prediksi AI, menyimulasikan gangguan, atau menerapkan semua mitigasi), isi array "actions" dengan perintah terstruktur yang sesuai dan set "executeImmediately": true.
3. Jika operator hanya bertanya informasi/analisis, berikan 0-2 "actions" opsional yang membantu sebagai saran dan set "executeImmediately": false.
4. Nilai "type" pada actions yang diizinkan:
   - "navigate" (isi "view": "overview" | "fleet" | "analytics" | "predictions" | "operations" | "blueprints" | "sdgs")
   - "filter_scale" (isi "scale": "semua" | "besar" | "kecil")
   - "charge_unit" (isi "targetId" dengan ID unit valid, mis. "KR-B04")
   - "reroute_unit" (isi "targetId" dengan ID unit valid)
   - "calibrate_unit" (isi "targetId" dengan ID unit valid)
   - "inspect_unit" (isi "targetId" dengan ID unit valid)
   - "mitigate_all"
   - "run_prediction"
   - "inject_fault" (isi "fault": "congestion" | "overheat" | "lidar")
   - "toggle_simulation"
5. Pilih "mood": "nominal" | "fokus" | "waspada" | "siaga".`;

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: prompt,
        system_instruction:
          "Kembalikan JSON terstruktur sesuai skema. Anda adalah Virtual Assistant Robot Kinetika Cloud. Gunakan Bahasa Indonesia profesional dan ringkas tanpa format markdown berlebihan.",
        generation_config: {
          thinking_level: "low",
        },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              reply: {
                type: "string",
                description: "Jawaban singkat dan jelas dari asisten robot.",
              },
              mood: {
                type: "string",
                description: "Salah satu: nominal, fokus, waspada, siaga",
              },
              executeImmediately: {
                type: "boolean",
                description:
                  "True jika operator memberi perintah langsung yang harus segera dieksekusi.",
              },
              actions: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    type: { type: "string" },
                    label: { type: "string" },
                    targetId: { type: "string" },
                    view: { type: "string" },
                    scale: { type: "string" },
                    fault: { type: "string" },
                  },
                  required: ["type", "label"],
                },
              },
            },
            required: ["reply", "mood", "executeImmediately", "actions"],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({
          error: "Asisten Robot tidak mengembalikan respons.",
        });
        return;
      }

      const parsed = JSON.parse(raw);
      res.json({
        timestamp: new Date().toISOString(),
        ...parsed,
      });
    } catch (err) {
      const details = getApiErrorDetails(err);
      res.status(details.status).json({ error: details.error });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distPath, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build tidak ditemukan.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Kinetika Cloud server aktif di http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Gagal menjalankan server:", err);
  process.exit(1);
});
