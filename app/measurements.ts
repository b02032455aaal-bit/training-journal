import { owner } from "./access.ts";
// YYYYMMDDhhmmss JST, weight, skeletal muscle, soft lean mass, fat mass,
// BMI, fat percent, BMR, score, waist, visceral level, body water, SMI.
type Row = [string, ...(number | null)[]];
const maxima = [700,400,600,650,200,100,20000,250,400,100,500,100];
function validStamp(stamp: unknown): stamp is string {
  if (typeof stamp !== "string" || !/^(19|20)\d{12}$/.test(stamp)) return false;
  const iso = stamp.replace(/^(....)(..)(..)(..)(..)(..)$/, "$1-$2-$3T$4:$5:$6");
  const date = new Date(iso + "Z");
  return Number.isFinite(date.valueOf()) && date.toISOString().startsWith(iso);
}
function validRow(row: unknown): row is Row {
  if (!Array.isArray(row) || row.length !== 13 || !validStamp(row[0]) || !(row[1] > 0)) return false;
  return maxima.every((max,i) => {
    const n = row[i+1];
    return n === null || (typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= max);
  });
}

function reply(body: object, status = 200) {
  return Response.json(body, { status, headers: {
    "Cache-Control": "private, no-store, max-age=0",
    "CDN-Cache-Control": "no-store",
    "Vary": "Cookie, Cf-Access-Jwt-Assertion",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, noarchive"
  }});
}
async function readHistory(config: Cloudflare.Env, id: string) {
  const rows = new Map<string, Row>();
  const {results} = await config.DB.prepare("SELECT stamp, payload FROM inbody_changes WHERE user_id = ?")
    .bind(id).all<{stamp:string, payload:string|null}>();
  for (const {stamp,payload} of results) {
    if (payload === null) rows.delete(stamp);
    else {
      const row = JSON.parse(payload);
      if (!validRow(row) || row[0] !== stamp) throw Error("Invalid change");
      rows.set(stamp,row);
    }
  }
  return rows;
}

export async function handleMeasurementRequest(request:Request, config:Cloudflare.Env) {
  const id = await owner(request, config);
  if (typeof id === "number") return reply({state:id === 503 ? "unavailable" : id === 401 ? "anonymous" : "restricted"},id);
  try {
    if (request.method !== "GET") {
      if (!["PUT","DELETE"].includes(request.method) ||
          request.headers.get("origin") !== new URL(request.url).origin ||
          request.headers.get("content-type")?.split(";")[0].trim() !== "application/json" ||
          request.headers.get("x-journal-action") !== "measurement")
        return reply({state:"denied"},403);
      const text = await request.text();
      if (text.length > 1200) return reply({state:"invalid"},400);
      const body = JSON.parse(text);
      const stamp = body?.stamp, row = body?.row;
      const remove = request.method === "DELETE";
      const limit = new Date(Date.now()+9*3600000).toISOString().slice(0,10).replaceAll("-","");
      if ((stamp != null && !validStamp(stamp)) || (remove && !stamp) ||
          (!remove && (!validRow(row) || row[0].slice(0,8) > limit))) return reply({state:"invalid"},400);
      const current = await readHistory(config, id);
      if (stamp && !current.has(stamp)) return reply({state:"missing"},409);
      if (!remove && row[0] !== stamp && current.has(row[0])) return reply({state:"duplicate"},409);
      // Keep deletion markers so imports cannot silently restore deleted measurements.
      const change = (key:string, payload:string|null) => config.DB.prepare(
        "INSERT INTO inbody_changes(user_id, stamp, payload) VALUES (?, ?, ?) " +
        "ON CONFLICT(user_id, stamp) DO UPDATE SET payload = excluded.payload"
      ).bind(id,key,payload);
      const writes = [];
      if (stamp && (remove || stamp !== row[0])) writes.push(change(stamp,null));
      if (!remove) writes.push(change(row[0],JSON.stringify(row)));
      await config.DB.batch(writes);
    }
    const rows = await readHistory(config, id);
    return reply({state:"owner",rows:[...rows.values()].sort((a,b)=>b[0].localeCompare(a[0]))});
  } catch(error) {
    if(error instanceof SyntaxError && request.method !== "GET") return reply({state:"invalid"},400);
    return reply({state:"unavailable"},503);
  }
}
