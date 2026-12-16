/**
 * Gyanodaya Learning — Authenticated Cloudflare R2 Video CDN Worker
 *
 * Why use this Worker CDN?
 * - Works 100% on Indian ISPs (Jio, Airtel, Vi, BSNL, ACT) without hitting blocked *.r2.cloudflarestorage.com
 * - Keeps your R2 bucket 100% PRIVATE (no public access needed)
 * - Verifies 20-minute expiring HMAC-SHA256 tokens on every video stream request (401 on direct/shared links)
 * - Supports HTTP 206 Partial Content Range streaming for instant seeking & pause-resume
 *
 * SETUP IN CLOUDFLARE DASHBOARD (2 minutes):
 * 1. Go to Workers & Pages -> Create -> Create Worker (name it e.g. "gyanodaya-cdn") -> Deploy.
 * 2. Click "Edit code", paste this entire file, and click "Deploy".
 * 3. Go to Worker -> Settings -> Bindings -> Add:
 *      - Type: R2 bucket
 *      - Variable name: VIDEO_BUCKET
 *      - R2 bucket: select your private bucket (e.g. gyanodaya-videos)
 * 4. Go to Worker -> Settings -> Variables and Secrets -> Add:
 *      - Type: Secret
 *      - Variable name: CDN_SECRET
 *      - Value: (create any strong secret string, e.g. "Gyanodaya_R2_CDN_Secret_2026!")
 *      (Paste this SAME secret into Gyanodaya Learning -> Settings -> Storage Settings -> Secret Key)
 * 5. (Optional) Under Worker -> Settings -> Domains & Routes, attach your custom domain (e.g. cdn.gyanodayalearning.in).
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Range, Content-Type, X-Upload-Secret',
  'Access-Control-Expose-Headers': 'Content-Range, Accept-Ranges, Content-Length',
};

function toBase64Url(buffer) {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function computeHmac(secret, payload) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(`r2-cdn-auth::${secret}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return toBase64Url(sig);
}

function timingSafeEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function parseRangeHeader(rangeHeader, totalSize) {
  if (!rangeHeader || !rangeHeader.startsWith('bytes=')) return null;
  const parts = rangeHeader.replace('bytes=', '').split('-');
  const start = parts[0] ? parseInt(parts[0], 10) : 0;
  const end = parts[1] ? Math.min(parseInt(parts[1], 10), totalSize - 1) : totalSize - 1;
  if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= totalSize) return null;
  return { offset: start, length: end - start + 1, start, end };
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const secret = env.CDN_SECRET || '';

    if (!env.VIDEO_BUCKET) {
      return new Response(JSON.stringify({ ok: false, message: 'R2 binding VIDEO_BUCKET is not configured on this Worker.' }), {
        status: 500,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    if (!secret) {
      return new Response(JSON.stringify({ ok: false, message: 'Worker secret CDN_SECRET is not configured.' }), {
        status: 500,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    // 1. Authenticated Health / Connection Test (used by Admin "Test R2 Connection")
    if (path === '/health' && request.method === 'GET') {
      const provided = request.headers.get('X-Upload-Secret') || '';
      if (!timingSafeEqual(provided, secret)) {
        return new Response(JSON.stringify({ ok: false, message: 'Invalid CDN_SECRET key.' }), {
          status: 401,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      }
      const list = await env.VIDEO_BUCKET.list({ limit: 1000 });
      const totalBytes = list.objects.reduce((acc, o) => acc + (o.size || 0), 0);
      return new Response(
        JSON.stringify({
          ok: true,
          message: 'Cloudflare R2 CDN Worker connected & authenticated successfully!',
          sampleObjectCount: list.objects.length,
          totalCount: list.objects.length,
          totalSizeMb: Math.round((totalBytes / (1024 * 1024)) * 100) / 100,
        }),
        { status: 200, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }

    // 2. Authenticated Admin Upload: PUT /upload/<fileName>
    if (path.startsWith('/upload/') && request.method === 'PUT') {
      const provided = request.headers.get('X-Upload-Secret') || '';
      if (!timingSafeEqual(provided, secret)) {
        return new Response(JSON.stringify({ message: 'Unauthorized upload.' }), {
          status: 401,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      }

      const objectKey = decodeURIComponent(path.slice('/upload/'.length)).replace(/^\/+/, '');
      if (!objectKey || objectKey.includes('..')) {
        return new Response(JSON.stringify({ message: 'Invalid file name.' }), {
          status: 400,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      }

      const contentType = request.headers.get('Content-Type') || 'video/mp4';
      await env.VIDEO_BUCKET.put(objectKey, request.body, {
        httpMetadata: { contentType },
      });

      return new Response(JSON.stringify({ ok: true, key: objectKey }), {
        status: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    // 3. Authenticated Student Video Streaming (HTTP 206 Range): GET /video/<fileName>?exp=&uid=&sig=
    if (path.startsWith('/video/') && (request.method === 'GET' || request.method === 'HEAD')) {
      const objectKey = decodeURIComponent(path.slice('/video/'.length)).replace(/^\/+/, '');
      const exp = parseInt(url.searchParams.get('exp') || '0', 10);
      const uid = url.searchParams.get('uid') || '0';
      const sig = url.searchParams.get('sig') || '';

      const nowSec = Math.floor(Date.now() / 1000);
      if (!exp || nowSec > exp || !sig) {
        return new Response(JSON.stringify({ message: 'Video token missing or expired.' }), {
          status: 401,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      }

      const expectedSig = await computeHmac(secret, `${objectKey}|${exp}|${uid}`);
      if (!timingSafeEqual(sig, expectedSig)) {
        return new Response(JSON.stringify({ message: 'Invalid video authentication signature.' }), {
          status: 401,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      }

      const headObj = await env.VIDEO_BUCKET.head(objectKey);
      if (!headObj) {
        return new Response(JSON.stringify({ message: 'Video not found.' }), {
          status: 404,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      }

      const contentType = headObj.httpMetadata?.contentType || 'video/mp4';
      const rangeHeader = request.headers.get('Range');
      const range = parseRangeHeader(rangeHeader, headObj.size);

      const baseHeaders = {
        ...CORS_HEADERS,
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'private, no-store',
        'Content-Disposition': 'inline',
      };

      if (request.method === 'HEAD') {
        return new Response(null, {
          status: 200,
          headers: { ...baseHeaders, 'Content-Length': String(headObj.size) },
        });
      }

      if (range) {
        const obj = await env.VIDEO_BUCKET.get(objectKey, {
          range: { offset: range.offset, length: range.length },
        });
        return new Response(obj.body, {
          status: 206,
          headers: {
            ...baseHeaders,
            'Content-Range': `bytes ${range.start}-${range.end}/${headObj.size}`,
            'Content-Length': String(range.length),
          },
        });
      }

      const obj = await env.VIDEO_BUCKET.get(objectKey);
      return new Response(obj.body, {
        status: 200,
        headers: { ...baseHeaders, 'Content-Length': String(headObj.size) },
      });
    }

    return new Response(JSON.stringify({ service: 'Gyanodaya R2 CDN Worker', status: 'Online' }), {
      status: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  },
};
