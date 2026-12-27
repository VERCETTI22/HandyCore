import { isUuid } from "@/lib/admin/params";
import { getCurrentAdmin } from "@/lib/server/auth";
import { getOrderPhoto } from "@/lib/server/orders";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getCurrentAdmin())) return new Response(null, { status: 404 });
  const { id } = await params;
  const photo = isUuid(id) ? await getOrderPhoto(id) : null;
  if (!photo) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(photo.bytes), {
    headers: {
      "Content-Type": photo.mime,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
