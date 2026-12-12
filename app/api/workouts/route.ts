import { env } from "cloudflare:workers";
import { workouts } from "../../workouts";
export const dynamic = "force-dynamic";
export async function GET(request:Request){return workouts(request,env);}
export async function POST(request:Request){return workouts(request,env);}
export async function PUT(request:Request){return workouts(request,env);}
export async function DELETE(request:Request){return workouts(request,env);}
