import { env } from "cloudflare:workers";
import { handleMeasurementRequest } from "../../measurements";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleMeasurementRequest(request, env);
}
export async function PUT(request: Request) {
  return handleMeasurementRequest(request, env);
}
export async function DELETE(request: Request) {
  return handleMeasurementRequest(request, env);
}
