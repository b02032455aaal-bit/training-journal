import handler from "vinext/server/fetch-handler";
import { backup } from "../app/backup";
export default {
  fetch: handler.fetch.bind(handler),
  async scheduled(_event: ScheduledController, env: Cloudflare.Env) {
    try { await backup(env); }
    catch { console.error("Daily D1 backup failed"); throw Error("Daily D1 backup failed"); }
  }
};
