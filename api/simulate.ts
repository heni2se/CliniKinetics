import { runSimulation } from '../server/pkEngine.ts';
import type { SimulationRequest } from '../src/types/pk.ts';

interface ApiRequest {
  method?: string;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ detail: 'Method not allowed.' });
  }

  let parsedBody: Partial<SimulationRequest> | null = null;
  if (typeof req.body === 'string') {
    try {
      parsedBody = JSON.parse(req.body) as Partial<SimulationRequest>;
    } catch {
      return res.status(400).json({ detail: 'Invalid JSON request body.' });
    }
  } else if (req.body && typeof req.body === 'object') {
    parsedBody = req.body as Partial<SimulationRequest>;
  }

  if (
    !parsedBody ||
    typeof parsedBody.drug_id !== 'string' ||
    typeof parsedBody.patient_weight_kg !== 'number' ||
    !Number.isFinite(parsedBody.patient_weight_kg) ||
    !parsedBody.wake_time ||
    !parsedBody.bed_time
  ) {
    return res.status(400).json({ detail: 'Invalid simulation payload parameters.' });
  }

  if (parsedBody.patient_weight_kg < 30 || parsedBody.patient_weight_kg > 200) {
    return res
      .status(400)
      .json({ detail: 'Patient weight must be between 30 and 200 kg.' });
  }

  const pythonBackendUrl = process.env.PYTHON_BACKEND_URL;
  if (pythonBackendUrl) {
    try {
      const upstream = await fetch(`${pythonBackendUrl}/api/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsedBody),
      });
      if (upstream.ok) {
        const data = await upstream.json();
        return res.status(200).json(data);
      }
    } catch {
      // Fallback to local closed-form TypeScript engine
    }
  }

  try {
    const result = runSimulation({
      drug_id: parsedBody.drug_id,
      selected_strength_mg: Number(parsedBody.selected_strength_mg ?? 10),
      patient_weight_kg: Number(parsedBody.patient_weight_kg),
      wake_time: parsedBody.wake_time,
      bed_time: parsedBody.bed_time,
      optimization_mode: parsedBody.optimization_mode ?? 'auto_calculate_optimal_dose',
    });
    return res.status(200).json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Simulation failed.';
    return res.status(400).json({ detail: message });
  }
}
