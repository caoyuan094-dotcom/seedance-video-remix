import { NextResponse } from "next/server";
import { getSeedanceConfigState } from "@/lib/seedance";

export async function GET() {
  return NextResponse.json(getSeedanceConfigState());
}
