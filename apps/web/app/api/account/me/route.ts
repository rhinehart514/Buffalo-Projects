import { deleteAccount, getAccount } from "../handler";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET(request: Request): Promise<Response> {
  return getAccount(request);
}

export async function DELETE(request: Request): Promise<Response> {
  return deleteAccount(request);
}
