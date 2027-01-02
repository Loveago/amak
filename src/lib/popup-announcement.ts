import { prisma } from "@/lib/prisma";
import type { PopupAnnouncementData } from "@/components/popup-announcement-modal";

export async function getActivePopupAnnouncement(): Promise<PopupAnnouncementData | null> {
  const rows = await prisma.systemSetting.findMany({
    where: {
      key: {
        in: [
          "popup_announcement_enabled",
          "popup_announcement_title",
          "popup_announcement_message",
          "popup_announcement_image",
          "popup_announcement_max_views",
          "popup_announcement_id",
          "popup_announcement_updated_at",
        ],
      },
    },
  });

  const map: Record<string, string> = {};
  for (const row of rows) map[row.key] = row.value;

  if (
    map.popup_announcement_enabled !== "true" ||
    (!map.popup_announcement_message?.trim() && !map.popup_announcement_image?.trim())
  ) {
    return null;
  }

  return {
    id: map.popup_announcement_id || "default",
    title: map.popup_announcement_title?.trim() || "Delivery update",
    message: map.popup_announcement_message?.trim() || "",
    imageUrl: map.popup_announcement_image?.trim() || null,
    maxViews: Math.max(1, parseInt(map.popup_announcement_max_views || "1", 10) || 1),
    updatedAt: map.popup_announcement_updated_at || undefined,
  };
}
