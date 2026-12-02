interface ApiRequest {
  method?: string;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
}

export default function handler(_req: ApiRequest, res: ApiResponse) {
  const pythonBackendUrl = process.env.PYTHON_BACKEND_URL;
  return res.status(200).json({
    status: 'ok',
    engine: pythonBackendUrl ? 'fastapi-proxy' : 'closed-form-ts',
  });
}
