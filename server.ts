import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { DRUGS_DB, toPublicDrugMetadata } from './server/drugsDb.ts';
import { runSimulation } from './server/pkEngine.ts';
import type { SimulationRequest } from './src/types/pk.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PYTHON_BACKEND_URL = process.env.PYTHON_BACKEND_URL;

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', engine: PYTHON_BACKEND_URL ? 'fastapi-proxy' : 'closed-form-ts' });
  });

  app.get('/api/drugs', async (_req, res) => {
    if (PYTHON_BACKEND_URL) {
      try {
        const upstream = await fetch(`${PYTHON_BACKEND_URL}/api/drugs`);
        if (upstream.ok) {
          const data = await upstream.json();
          return res.json(data);
        }
      } catch {
        // Fallback to local engine if Python server is not active
      }
    }
    return res.json(Object.values(DRUGS_DB).map(toPublicDrugMetadata));
  });

  app.post('/api/simulate', async (req, res) => {
    const body = req.body as Partial<SimulationRequest>;
    if (
      !body ||
      typeof body.drug_id !== 'string' ||
      typeof body.patient_weight_kg !== 'number' ||
      !Number.isFinite(body.patient_weight_kg) ||
      !body.wake_time ||
      !body.bed_time
    ) {
      return res.status(400).json({ detail: 'Invalid simulation payload parameters.' });
    }

    if (body.patient_weight_kg < 30 || body.patient_weight_kg > 200) {
      return res
        .status(400)
        .json({ detail: 'Patient weight must be between 30 and 200 kg.' });
    }

    if (PYTHON_BACKEND_URL) {
      try {
        const upstream = await fetch(`${PYTHON_BACKEND_URL}/api/simulate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        if (upstream.ok) {
          const data = await upstream.json();
          return res.json(data);
        }
      } catch {
        // Fallback to local closed-form engine
      }
    }

    try {
      const result = runSimulation({
        drug_id: body.drug_id,
        selected_strength_mg: Number(body.selected_strength_mg ?? 10),
        patient_weight_kg: Number(body.patient_weight_kg),
        wake_time: body.wake_time,
        bed_time: body.bed_time,
        optimization_mode: body.optimization_mode ?? 'auto_calculate_optimal_dose',
      });
      return res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Simulation failed.';
      return res.status(400).json({ detail: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CliniKinetics server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
