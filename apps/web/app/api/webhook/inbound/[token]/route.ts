import { handleInbound } from "../handler";
interface Params {
  params: Promise<{ token: string }>;
}
export async function POST(request: Request, { params }: Params) {
  return handleInbound(request, (await params).token);
}
