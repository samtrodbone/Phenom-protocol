import { Direction, HardMapFloor, HardMapRoom } from '../types/phenom';
import { generateBicameralSphere } from '../utils/onboardModel';

/**
 * Default Bicameral Sphere maps (generated via Alpha Game Theory × Beta Story Form).
 * Every run carves a fresh dynamic map seeded by the run cipher; these baseline
 * spheres provide consistent fallback / multiplayer staging.
 */
const sphere1 = generateBicameralSphere(1, 'want', 'BASE-SPHERE-1', 0, 'lazarus-bicameral-slm');
const sphere2 = generateBicameralSphere(2, 'want', 'BASE-SPHERE-2', 0, 'lazarus-bicameral-slm');
const sphere3 = generateBicameralSphere(3, 'want', 'BASE-SPHERE-3', 0, 'lazarus-bicameral-slm');

export const HARD_MAPS: Record<1 | 2 | 3, HardMapFloor> = {
  1: sphere1.floorMap,
  2: sphere2.floorMap,
  3: sphere3.floorMap,
};

export function getRoomById(floor: HardMapFloor, roomId: string): HardMapRoom | undefined {
  return floor.rooms.find((r) => r.id === roomId);
}

export function getAdjacentRoom(
  floor: HardMapFloor,
  current: HardMapRoom,
  dir: Direction
): HardMapRoom | undefined {
  if (!current.exits.includes(dir)) return undefined;
  const dx = dir === 'E' ? 1 : dir === 'W' ? -1 : 0;
  const dy = dir === 'S' ? 1 : dir === 'N' ? -1 : 0;
  return floor.rooms.find((r) => r.x === current.x + dx && r.y === current.y + dy);
}
