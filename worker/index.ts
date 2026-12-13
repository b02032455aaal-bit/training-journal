import { coach, coachOrigin } from "../app/coach";
import viewer from "../coach.html?raw";
import handler from "vinext/server/fetch-handler";
import { backup } from "../app/backup";
export default {
  fetch(req:Request, env:Cloudflare.Env, ctx:ExecutionContext) {
    const url=new URL(req.url);
    if (url.origin===coachOrigin || ["/coach","/api/coach","/api/coach-view"].includes(url.pathname)) return coach(req,env,viewer);
    return handler.fetch(req,env,ctx);
  },
  async scheduled(_event: ScheduledController, env: Cloudflare.Env) {
    try { await backup(env); }
    catch { console.error("Daily D1 backup failed"); throw Error("Daily D1 backup failed"); }
  }
};
