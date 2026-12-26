import html from "../journal.html?raw";

export const dynamic = "force-dynamic";

export function GET() {
  const page = html
    .replace("coach-management.js?v=1","coach-management.js?v=3")
    .replace("日付・記録名・時間", "日付・記録名・種別・時間")
    .replace(/lift-editor\.js\?v=[^"]+/g,"lift-editor.js?v=bulksets1")
    .replace(/(analysis|progress)\.js\?v=[^"]+/g, "$1.js?v=coach2");
  return new Response(page, { headers: {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-cache",
    "Referrer-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff"
  }});
}
