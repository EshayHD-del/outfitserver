// Cloudflare Worker for ESHAY Outfit Storage
// Deploy: Copy this into the Cloudflare Workers dashboard or use wrangler CLI
// Add KV namespace binding named OUTFITS

const AUTH_KEY = '4914097458719804302';

async function handleRequest(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    // Auth check (skip for OPTIONS/CORS preflight)
    const authKey = request.headers.get('x-auth-key');
    if (method !== 'OPTIONS' && authKey !== AUTH_KEY) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json', ...corsHeaders() }
        });
    }

    // CORS preflight
    if (method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: corsHeaders() });
    }

    // GET /api/outfits - list all outfits
    if (method === 'GET' && path === '/api/outfits') {
        const list = [];
        const prefix = 'outfit:';
        const kvList = await OUTFITS.list({ prefix });
        for (const key of kvList.keys) {
            const val = JSON.parse(await OUTFITS.get(key.name));
            list.push({ id: key.name.replace(prefix, ''), name: val.name, createdAt: val.createdAt });
        }
        return new Response(JSON.stringify({ outfits: list }), {
            headers: { 'Content-Type': 'application/json', ...corsHeaders() }
        });
    }

    // GET /api/outfits/:id - get single outfit
    const getMatch = path.match(/^\/api\/outfits\/([a-f0-9]+)$/);
    if (method === 'GET' && getMatch) {
        const id = getMatch[1];
        const data = await OUTFITS.get(`outfit:${id}`);
        if (!data) {
            return new Response(JSON.stringify({ error: 'Not found' }), {
                status: 404,
                headers: { 'Content-Type': 'application/json', ...corsHeaders() }
            });
        }
        return new Response(JSON.stringify({ outfit: JSON.parse(data) }), {
            headers: { 'Content-Type': 'application/json', ...corsHeaders() }
        });
    }

    // POST /api/outfits - save outfit
    if (method === 'POST' && path === '/api/outfits') {
        const body = await request.json();
        if (!body.name || !body.data) {
            return new Response(JSON.stringify({ error: 'Name and data required' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json', ...corsHeaders() }
            });
        }
        const id = crypto.randomUUID().replace(/-/g, '').substring(0, 16);
        const outfit = { id, name: body.name, data: body.data, createdAt: new Date().toISOString() };
        await OUTFITS.put(`outfit:${id}`, JSON.stringify(outfit));
        return new Response(JSON.stringify({ success: true, id }), {
            headers: { 'Content-Type': 'application/json', ...corsHeaders() }
        });
    }

    // DELETE /api/outfits/:id
    const delMatch = path.match(/^\/api\/outfits\/([a-f0-9]+)$/);
    if (method === 'DELETE' && delMatch) {
        const id = delMatch[1];
        await OUTFITS.delete(`outfit:${id}`);
        return new Response(JSON.stringify({ success: true }), {
            headers: { 'Content-Type': 'application/json', ...corsHeaders() }
        });
    }

    return new Response(JSON.stringify({ error: 'Not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json', ...corsHeaders() }
    });
}

function corsHeaders() {
    return {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, x-auth-key',
    };
}

addEventListener('fetch', event => {
    event.respondWith(handleRequest(event.request));
});
