declare module "*.html?raw" {
  const html: string;
  export default html;
}
declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    ARCHIVE: D1Database;
    INBODY_OWNER?: string;
    ACCESS_ISSUER?: string;
    ACCESS_AUD?: string;
  }
}
