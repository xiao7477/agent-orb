/** UI signals are independent of the character's expression and task animation. */
export const DOBU_BADGES = {
  message: { label: '新消息', color: '#ff3b30' },
  complete: { label: '完成信号', color: '#20c76a' },
  approval: { label: '需要审批', color: '#ff3b30' },
} as const;
export type DobuBadge = keyof typeof DOBU_BADGES;

/** Coordinates use the same 100 x 100 frame as every family member. */
export function badgeMetrics(requestedSize: number) {
  const size = Number.isFinite(requestedSize) && requestedSize > 0 ? requestedSize : 40;
  const units = 100 / size;
  const radius = Math.max(5, Math.min(size * 0.22, 24)) * units / 2;
  const border = Math.max(0.85, Math.min(size * 0.022, 1.5)) * units;
  const height = Math.max(9, Math.min(size * 0.32, 40)) * units;
  const width = Math.max(2, Math.min(size * 0.065, 7)) * units;
  const x = Math.min(85, 98 - radius - border / 2);
  const y = Math.max(17, radius + border / 2 + 1);
  // Place the taller approval glyph separately, leaving the eyes clear at 16px.
  const dotX = Math.min(87, 99 - width / 2 - border);
  const approvalY = Math.max(17, height * 0.38 + width / 2 + border + 1);
  return { x, y, radius, border, width, dotX, dotY: approvalY + height * 0.35, stem: `M${dotX} ${approvalY - height * 0.38}L${dotX} ${approvalY + height * 0.05}` };
}

/** Static SVG exports share the component's exact badge geometry. */
export function serializeBadge(badge: DobuBadge | undefined, size: number): string {
  if (!badge) return '';
  const { color } = DOBU_BADGES[badge];
  const { x, y, radius, border, width, dotX, dotY, stem } = badgeMetrics(size);
  const graphic = badge === 'approval'
    ? `<path d="${stem}" fill="none" stroke="#ffffff" stroke-width="${width + border * 2}" stroke-linecap="round"/><circle cx="${dotX}" cy="${dotY}" r="${width / 2 + border}" fill="#ffffff"/><path d="${stem}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/><circle cx="${dotX}" cy="${dotY}" r="${width / 2}" fill="${color}"/>`
    : `<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}" stroke="#ffffff" stroke-width="${border}"/>`;
  return `<g data-badge-mark="${badge}" data-badge-color="${color}" aria-hidden="true">${graphic}</g>`;
}
