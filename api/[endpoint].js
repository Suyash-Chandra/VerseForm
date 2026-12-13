import worker from '../dist/server/api.js';

// Vercel serves public/ directly. Only API requests enter this adapter.
export default async function handler(req, res) {
  try {
    const url = new URL(req.url, 'https://verseform.local');
    const path = url.pathname.match(/^\/api\/([a-z-]+)\/?$/);
    const endpoint = path?.[1] || req.query?.endpoint;
    if (typeof endpoint !== 'string' || !/^[a-z-]+$/.test(endpoint)) {
      return sendError(res, 404, 'Unknown API route.');
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD');
      return sendError(res, 405, 'Method not allowed.');
    }
    url.pathname = '/api/' + endpoint;
    const response = await worker.fetch(new Request(url, {method:req.method}), {
      YOUTUBE_API_KEY: process.env.YOUTUBE_API_KEY,
      SPOTIFY_CLIENT_ID: process.env.SPOTIFY_CLIENT_ID
    });
    if (!response.headers.get('content-type')?.includes('application/json')) {
      return sendError(res, response.status === 404 ? 404 : 502, 'No JSON response for this route.');
    }
    const body = req.method === 'HEAD' ? undefined : await response.text();
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(body);
  } catch {
    sendError(res, 500, 'The music service could not complete this request.');
  }
}

function sendError(res, status, error) {
  res.writeHead(status, {'Content-Type':'application/json', 'Cache-Control':'no-store'});
  res.end(JSON.stringify({error}));
}
