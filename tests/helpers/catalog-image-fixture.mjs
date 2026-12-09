import assert from 'node:assert/strict';

export function catalogImage(url) {
  return { url, key: 'fixture', width: 32, height: 32, sha256: 'fixture' };
}

export function mockCatalogStorage(t) {
  const oldToken = process.env.UPLOADTHING_TOKEN;
  process.env.UPLOADTHING_TOKEN = Buffer.from(JSON.stringify({
    apiKey: 'sk_fixture', appId: 'catalogfixture', regions: ['fixture'],
  })).toString('base64');
  t.after(() => {
    if (oldToken === undefined) delete process.env.UPLOADTHING_TOKEN;
    else process.env.UPLOADTHING_TOKEN = oldToken;
  });
  const stored = new Map();
  const uploads = [];
  const deletions = [];
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    if (request.method === 'PUT') {
      const id = url.searchParams.get('x-ut-custom-id');
      const ufsUrl = `https://catalogfixture.ufs.sh/f${url.pathname}`;
      const files = (await request.formData()).getAll('file');
      assert.equal(files.length, 1);
      assert.equal(files[0].type, 'image/webp');
      stored.set(ufsUrl, { id, bytes: Buffer.from(await files[0].arrayBuffer()) });
      uploads.push(ufsUrl);
      return Response.json({ ufsUrl });
    }
    assert.equal(url.pathname, '/v6/deleteFiles');
    const { customIds } = await request.json();
    deletions.push(...customIds);
    for (const [imageUrl, { id }] of stored) if (customIds.includes(id)) stored.delete(imageUrl);
    return Response.json({ success: true, deletedCount: customIds.length });
  });
  return { stored, uploads, deletions };
}
