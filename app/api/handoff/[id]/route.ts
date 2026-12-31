const HIDDEN = { error: "That report is not available." };

export async function GET() {
  return Response.json(HIDDEN, { status: 404 });
}

export async function POST() {
  return Response.json(HIDDEN, { status: 404 });
}
