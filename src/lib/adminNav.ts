// Sade: Yönetim sekmelerinin hangi grubun açılacağını belirler.
// Teknik: Tam eşleşme, en uzun önek ve boş liste durumları saf fonksiyon üzerinden doğrulanır.
export type AdminNavGroup = {
  title: string;
  links: Array<{ href: string; label: string }>;
};

export function resolveActiveKey(groups: AdminNavGroup[], pathname: string): string {
  if (groups.length === 0) return "";

  let activeGroup: AdminNavGroup | null = null;
  let activeHref = "";

  for (const group of groups) {
    for (const link of group.links) {
      const matches =
        pathname === link.href || pathname.startsWith(`${link.href}/`);
      if (!matches) continue;
      if (activeGroup === null || link.href.length > activeHref.length) {
        activeGroup = group;
        activeHref = link.href;
      }
    }
  }

  if (activeGroup === null) return groups[0].title;
  return activeGroup.title;
}
