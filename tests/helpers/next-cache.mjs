// Node unit tests execute route handlers without Next's cache request scope.
export const cacheTag = () => {};
export const cacheLife = () => {};
export const invalidations = [];
export const revalidateTag = (tag, profile) => { invalidations.push({ tag, profile }); };
