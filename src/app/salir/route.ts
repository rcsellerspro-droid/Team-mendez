import { NextResponse, type NextRequest } from "next/server";
import { crearClienteServidor } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await crearClienteServidor();
  const alcance = request.nextUrl.searchParams.get("todas") === "1" ? "global" : "local";
  await supabase.auth.signOut({ scope: alcance });
  return NextResponse.redirect(new URL("/ingresar", request.url), { status: 303 });
}
