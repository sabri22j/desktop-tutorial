const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const APIFY_ACTOR = 'sinodata~taobao-product-search';
const JUSTONE_URL = 'https://api.justoneapi.com/api/taobao/get-item-detail/v5';

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const toNumber = (v: unknown) => {
  const n = parseFloat(String(v ?? ''));
  return Number.isFinite(n) ? n : null;
};

const toHttps = (s: string) => (s.startsWith('//') ? 'https:' + s : s);

const lowestPrice = (range: unknown) => {
  const nums = String(range ?? '').split(/[^0-9.]+/).map(Number).filter((n) => Number.isFinite(n) && n > 0);
  return nums.length ? Math.min(...nums) : null;
};

function normalizeApify(it: any) {
  const id = String(it.itemId ?? '');
  const image = it.imageUrl ? toHttps(it.imageUrl) : null;
  return {
    id,
    title: it.title ?? '',
    image,
    images: image ? [image] : [],
    originalPrice: toNumber(it.originalPrice),
    promoPrice: toNumber(it.price),
    sales: null,
    shop: it.shopName ?? null,
    url: it.url ?? `https://item.taobao.com/item.htm?id=${id}`,
    variants: [],
  };
}

function normalizeJustOne(data: any) {
  const item = data.item ?? {};
  const id = String(item.num_iid ?? '');
  const images: string[] = (item.images ?? []).filter(Boolean).map(toHttps);
  return {
    id,
    title: item.title ?? '',
    image: images[0] ?? null,
    images,
    originalPrice: lowestPrice(item.skus?.price),
    promoPrice: lowestPrice(item.skus?.promotion_price) ?? lowestPrice(item.skus?.price),
    sales: item.sales ?? null,
    shop: data.seller?.shop_title ?? null,
    url: item.detail_url ? toHttps(item.detail_url) : `https://item.taobao.com/item.htm?id=${id}`,
    variants: (item.sku_props ?? []).map((p: any) => ({
      name: p.name ?? '',
      values: (p.values ?? []).map((v: any) => v.name ?? ''),
    })),
  };
}

function itemIdFromLink(raw: string) {
  try {
    const u = new URL(raw);
    if (!/(^|\.)(taobao|tmall)\.(com|hk)$/i.test(u.hostname)) return null;
    return u.searchParams.get('id') || u.searchParams.get('itemId') || null;
  } catch {
    return null;
  }
}

function describe(items: any[]) {
  if (!items.length) return 'Apify n\'a renvoyé aucun résultat pour ce lien.';
  return JSON.stringify(items[0]).slice(0, 300);
}

async function runApify(input: Record<string, unknown>): Promise<any[]> {
  const token = Deno.env.get('APIFY_TOKEN');
  if (!token) throw new Error('not_configured');
  const res = await fetch(`https://api.apify.com/v2/acts/${APIFY_ACTOR}/run-sync-get-dataset-items`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error('apify:' + (data?.error?.message ?? `HTTP ${res.status}`));
  return Array.isArray(data) ? data : [];
}

async function fetchJustOne(itemId: string) {
  const token = Deno.env.get('JUSTONE_TOKEN');
  if (!token) throw new Error('not_configured');
  const res = await fetch(`${JUSTONE_URL}?token=${encodeURIComponent(token)}&itemId=${encodeURIComponent(itemId)}`);
  const body = await res.json().catch(() => null);
  if (!res.ok || !body || body.code !== 0) throw new Error('justone:' + (body?.message ?? `HTTP ${res.status}`));
  return body.data;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const { q, url } = await req.json();

    if (url) {
      const id = itemIdFromLink(url);
      if (!id) return reply({ error: 'unsupported_link' }, 400);
      const data = await fetchJustOne(id);
      if (!data?.item?.title) return reply({ error: 'not_found' }, 404);
      return reply({ items: [normalizeJustOne(data)] });
    }

    if (q) {
      const items = await runApify({ keywords: [String(q)] });
      const list = items.filter((it: any) => it.type === 'product' && it.itemId);
      return reply({ items: list.map(normalizeApify) });
    }

    return reply({ error: 'missing_input' }, 400);
  } catch (e) {
    if (e.message === 'not_configured') return reply({ error: 'not_configured' }, 503);
    if (e.message.startsWith('apify:')) return reply({ error: 'api_error', message: e.message.slice(6) }, 502);
    if (e.message.startsWith('justone:')) return reply({ error: 'api_error', message: e.message.slice(8) }, 502);
    return reply({ error: 'server_error', message: e.message }, 500);
  }
});
