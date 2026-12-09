// The v7 token includes the app ID. Only the public hostname leaves this module.
export function uploadThingImageHost() {
  try {
    const { appId } = JSON.parse(Buffer.from(process.env.UPLOADTHING_TOKEN ?? '', 'base64').toString('utf8'));
    if (typeof appId === 'string' && /^[a-z0-9-]+$/i.test(appId)) return `${appId.toLowerCase()}.ufs.sh`;
  } catch {
    return undefined;
  }
}
