import { readTakeBack, withdrawTakeBack } from "./handler";

interface Params {
  params: Promise<{ secret: string }>;
}

export async function GET(request: Request, { params }: Params) {
  return readTakeBack(request, (await params).secret);
}

export async function DELETE(request: Request, { params }: Params) {
  return withdrawTakeBack(request, (await params).secret);
}
