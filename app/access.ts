import { createRemoteJWKSet, jwtVerify } from "jose";

const keys = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
export async function owner(request: Request, env: Cloudflare.Env) {
  const issuer = env.ACCESS_ISSUER?.trim().replace(/\/$/, "");
  const email = env.INBODY_OWNER?.trim().toLowerCase();
  const audience = env.ACCESS_AUD?.trim();
  if (!issuer || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) || !email || !audience)
    return 503;
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return 401;
  try {
    let key = keys.get(issuer);
    if (!key) {
      key = createRemoteJWKSet(new URL(issuer + "/cdn-cgi/access/certs"));
      keys.set(issuer, key);
    }
    const {payload} = await jwtVerify(token, key, {
      issuer, audience, algorithms: ["RS256"], requiredClaims: ["exp","sub","email"]
    });
    if (typeof payload.email !== "string" || payload.email.trim().toLowerCase() !== email) return 403;
    return "owner-v1";
  } catch { return 403; }
}
