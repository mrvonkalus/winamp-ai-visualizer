// Vercel-style serverless function for AI skin/preset generation
// Falls back to offline generation when no API key is present

import { clientIpFromHeaders } from '../src/net/clientIp.js';

interface SummonRequest {
  prompt: string;
}

const rateLimits = new Map<string, { count: number; reset: number }>();

async function handler(req: Request): Promise<Response> {
  // CORS headers
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Permissions-Policy': 'microphone=(self)',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }

  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ error: 'Method not allowed' }),
      { status: 405, headers }
    );
  }

  try {
    const ip = clientIpFromHeaders(req.headers);
    
    // Rate limit: 10 per minute per IP
    const now = Date.now();
    const limit = rateLimits.get(ip);
    if (limit) {
      if (now < limit.reset) {
        if (limit.count >= 10) {
          return new Response(
            JSON.stringify({ error: 'Rate limit exceeded' }),
            { status: 429, headers }
          );
        }
        limit.count++;
      } else {
        rateLimits.set(ip, { count: 1, reset: now + 60000 });
      }
    } else {
      rateLimits.set(ip, { count: 1, reset: now + 60000 });
    }

    const contentLength = req.headers.get('content-length');
    if (contentLength && parseInt(contentLength, 10) > 2048) {
      return new Response(
        JSON.stringify({ error: 'Request too large' }),
        { status: 413, headers }
      );
    }

    const body: SummonRequest = await req.json();
    const { prompt } = body;

    if (!prompt || typeof prompt !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Invalid prompt' }),
        { status: 400, headers }
      );
    }

    if (prompt.length > 200) {
      return new Response(
        JSON.stringify({ error: 'Prompt too long' }),
        { status: 400, headers }
      );
    }

    // Check for API keys (OpenAI, Anthropic, etc.)
    const hasAPIKey = !!(
      process.env.OPENAI_API_KEY ||
      process.env.ANTHROPIC_API_KEY ||
      process.env.GOOGLE_AI_KEY
    );

    let result;

    if (hasAPIKey) {
      // TODO: Call LLM to generate skin + preset
      // For now, fall back to offline generation
      // In production, this would call an LLM with a prompt like:
      // "Generate a Winamp skin and WebGL shader preset for: {prompt}"
      result = await generateWithLLM(prompt);
    } else {
      // No AI key configured: tell the client to use its richer in-browser
      // offline summoner (src/summoner/offline.ts) instead of this fallback.
      return new Response(
        JSON.stringify({ error: 'No AI key configured', offline: true }),
        { status: 501, headers }
      );
    }

    // Validate result
    if (!validateSummonResult(result)) {
      result = offlineSummon(prompt);
    }

    return new Response(JSON.stringify(result), { status: 200, headers });
  } catch (err) {
    console.error('Summon error:', err);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers }
    );
  }
}

// Web-standard fetch handler (Vercel Node.js runtime)
export default { fetch: handler };

// Placeholder for LLM generation
async function generateWithLLM(prompt: string): Promise<any> {
  // In production, this would make an API call to an LLM
  // For now, fall back to offline
  return offlineSummon(prompt);
}

// Offline generation (duplicated from client code for server-side use)
function offlineSummon(prompt: string): any {
  const colors = extractColors(prompt);
  const theme = detectTheme(prompt);

  const primary = colors[0] || '#00ff00';
  const secondary = colors[1] || '#00cc00';
  const highlight = colors[2] || '#00ffff';

  return {
    skin: {
      name: `Generated: ${prompt.substring(0, 20)}`,
      palette: {
        primary,
        secondary,
        background: '#0a0a0a',
        text: primary,
        textAlt: secondary,
        highlight,
        spectrum: [secondary, primary, highlight]
      },
      fontFamily: 'monospace'
    },
    preset: {
      name: `${theme.charAt(0).toUpperCase() + theme.slice(1)} - ${prompt.substring(0, 20)}`,
      glsl: themePresets[theme] || themePresets.matrix
    }
  };
}

const colorKeywords: Record<string, string> = {
  red: '#ff0000',
  green: '#00ff00',
  blue: '#0000ff',
  cyan: '#00ffff',
  magenta: '#ff00ff',
  yellow: '#ffff00',
  orange: '#ff8800',
  purple: '#8800ff',
  pink: '#ff0088'
};

const themePresets: Record<string, string> = {
  matrix: 'vec4 fragment(vec2 uv) { return vec4(0.0, uv.y * uBass, 0.0, 1.0); }',
  fire: 'vec4 fragment(vec2 uv) { return vec4(uv.y * uBass, uv.y * 0.5, 0.0, 1.0); }',
  ocean: 'vec4 fragment(vec2 uv) { return vec4(0.0, uv.y * 0.5, uBass, 1.0); }',
  space: 'vec4 fragment(vec2 uv) { return vec4(uTreb, uMid, uBass, 1.0); }',
  rainbow: 'vec4 fragment(vec2 uv) { return vec4(uv.x, uv.y, uBass, 1.0); }'
};

function extractColors(prompt: string): string[] {
  const words = prompt.toLowerCase().split(/\s+/);
  const colors: string[] = [];

  for (const word of words) {
    if (colorKeywords[word]) {
      colors.push(colorKeywords[word]);
    }
  }

  if (colors.length === 0) {
    colors.push('#00ff00', '#00cc00', '#00ffff');
  }

  return colors;
}

function detectTheme(prompt: string): string {
  const lower = prompt.toLowerCase();

  if (lower.includes('matrix') || lower.includes('code') || lower.includes('rain')) {
    return 'matrix';
  }
  if (lower.includes('fire') || lower.includes('flame')) {
    return 'fire';
  }
  if (lower.includes('ocean') || lower.includes('water')) {
    return 'ocean';
  }
  if (lower.includes('space') || lower.includes('star')) {
    return 'space';
  }
  if (lower.includes('rainbow') || lower.includes('color')) {
    return 'rainbow';
  }

  return 'matrix';
}

function validateSummonResult(obj: any): boolean {
  return !!(
    obj &&
    obj.skin &&
    obj.preset &&
    typeof obj.skin.name === 'string' &&
    typeof obj.preset.glsl === 'string'
  );
}
