declare module "*.html?raw" {
  const html: string;
  export default html;
}
declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    INBODY_OWNER?: string;
    INBODY_DATA_0?: string;
    INBODY_DATA_1?: string;
  }
}
