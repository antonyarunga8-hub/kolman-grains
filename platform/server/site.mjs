/* After something is published: the live site is rebuilt through a Netlify build hook when one is
   configured. The local server renders on request, so it only needs its cache cleared. */
let version = 0;
export const siteVersion = () => version;
export async function siteChanged() {
  version += 1;
  const hook = process.env.NETLIFY_BUILD_HOOK;
  if (!hook) return process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME ? 'needs_deploy' : 'live';
  try { const r = await fetch(hook, { method: 'POST', signal: AbortSignal.timeout(8000) }); return r.ok ? 'building' : 'build_failed'; } catch { return 'build_failed'; }
}
