export const CAR_COLORS = [
  'red',
  'yellow',
  'blue',
  'green',
  'purple',
  'orange',
] as const;

export type CarColor = (typeof CAR_COLORS)[number];

export const CAR_VIEWS = [
  'front-open',
  'front-closed',
  'left',
  'right',
] as const;

export type CarView = (typeof CAR_VIEWS)[number];

export const TUNNEL_DIRECTIONS = ['down', 'left', 'right', 'up'] as const;
export type Direction = (typeof TUNNEL_DIRECTIONS)[number];

export const COLOR_META: Record<
  CarColor,
  { labelVi: string; hex: string; ringClass: string }
> = {
  red: { labelVi: 'Đỏ', hex: '#EF4444', ringClass: 'ring-red-400' },
  yellow: { labelVi: 'Vàng', hex: '#FACC15', ringClass: 'ring-yellow-300' },
  blue: { labelVi: 'Xanh dương', hex: '#38BDF8', ringClass: 'ring-sky-400' },
  green: { labelVi: 'Xanh lá', hex: '#4ADE80', ringClass: 'ring-green-400' },
  purple: { labelVi: 'Tím', hex: '#A855F7', ringClass: 'ring-purple-400' },
  orange: { labelVi: 'Cam', hex: '#FB923C', ringClass: 'ring-orange-400' },
};

export function getCarSpriteUrl(color: CarColor, view: CarView): string {
  return `/assets/sprites/cars/${color}-${view}.png`;
}

export function getObstacleSpriteUrl(
  kind: 'wall' | 'blind-box' | `tunnel-${Direction}`,
): string {
  return `/assets/sprites/obstacles/${kind}.png`;
}

export function getKeySpriteUrl(color: CarColor): string {
  return `/assets/sprites/keys/key-${color}.png`;
}

export function getLongTunnelSpriteUrl(
  color: CarColor,
  part: 'full' | 'tail' | 'body' | 'door',
): string {
  return `/assets/sprites/long-tunnels/long-${color}-${part}.png`;
}
