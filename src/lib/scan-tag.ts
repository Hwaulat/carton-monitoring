import type { CartonMapping, ScanTagSnapshot, ScanTransactionItem } from "./types";

export function resolveScanTag(
  item: ScanTransactionItem,
  savedAt: string,
  mappings: CartonMapping[],
): ScanTagSnapshot {
  const scannedAt = Date.parse(item.firstSeenAt ?? savedAt);
  const mapping = mappings
    .filter((entry) => {
      const matches = item.cartonId ? entry.cartonId === item.cartonId : entry.tagId === item.tagId;
      return matches && Date.parse(entry.mappedAt) <= scannedAt;
    })
    .sort((a, b) => Date.parse(b.mappedAt) - Date.parse(a.mappedAt))[0];

  const product = mapping?.product ?? mapping?.sku;
  return {
    tagId: item.tagId,
    cartonId: item.cartonId ?? mapping?.cartonId ?? null,
    details: {
      ...(product && { product }),
      ...(mapping?.sku && { skuNumber: mapping.sku }),
      ...(mapping?.cartonSize && { cartonSize: mapping.cartonSize }),
      ...item.details,
    },
    unitsPerCarton: mapping?.unitsPerCarton ?? null,
  };
}
