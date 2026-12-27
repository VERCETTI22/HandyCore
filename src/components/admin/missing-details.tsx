import Link from "next/link";
import { missingDetails } from "@/lib/server/settings";
import type { BusinessDetails } from "@/lib/server/schema";

/** Says what is still blank in the seller block, and who can fill it in. */
export function MissingDetails({
  business,
  isOwner,
}: {
  business: BusinessDetails;
  isOwner: boolean;
}) {
  const missing = missingDetails(business);
  if (missing.length === 0) return null;
  return (
    <p className="mb-5 rounded-2xl bg-brand-tint px-4 py-3 text-sm text-ink">
      В реквизитах не заполнено: {missing.join(", ")}.{" "}
      {isOwner ? (
        <Link href="/admin/settings" className="font-bold underline underline-offset-4">
          Заполнить
        </Link>
      ) : (
        "Их может заполнить владелец."
      )}
    </p>
  );
}
