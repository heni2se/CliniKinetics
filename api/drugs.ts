import { DRUGS_DB, toPublicDrugMetadata } from '../server/drugsDb.ts';

interface ApiRequest {
  method?: string;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method && req.method !== 'GET') {
    return res.status(405).json({ detail: 'Method not allowed.' });
  }

  const pythonBackendUrl = process.env.PYTHON_BACKEND_URL;
  if (pythonBackendUrl) {
    try {
      const upstream = await fetch(`${pythonBackendUrl}/api/drugs`);
      if (upstream.ok) {
        const data = await upstream.json();
        return res.status(200).json(data);
      }
    } catch {
      // Fallback to local TypeScript drug database
    }
  }

  return res.status(200).json(Object.values(DRUGS_DB).map(toPublicDrugMetadata));
}
