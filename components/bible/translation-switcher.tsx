"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function TranslationSwitcher({
  translations,
  value,
}: {
  translations: { id: string; name: string }[];
  value: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <Select
      value={value}
      onValueChange={(next) => {
        const query = new URLSearchParams(params.toString());
        query.set("t", next);
        router.replace(`${pathname}?${query.toString()}`, { scroll: false });
      }}
    >
      <SelectTrigger aria-label="Translation" className="w-auto min-w-28" size="sm">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {translations.map((t) => (
          <SelectItem key={t.id} value={t.id}>
            {t.id} · {t.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
