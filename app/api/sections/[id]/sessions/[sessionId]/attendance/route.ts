const HIDDEN = { error: "Subject attendance is not used. Take the daily class register." };

export async function GET() {
  return Response.json(HIDDEN, { status: 404 });
}

export async function POST() {
  return Response.json(HIDDEN, { status: 404 });
}
