// Capacity management service (live updates propagate to Student Plan screen)
import { DEFAULT_CAPACITY } from '../config/rules.config.js';
import { getItem, setItem } from './storage.js';

const CAP_KEY = 'onedoor_capacity_v1';

export function getCapacityMap() {
  const stored = getItem(CAP_KEY, null);
  if (!stored) {
    const initial = structuredClone(DEFAULT_CAPACITY);
    setItem(CAP_KEY, initial);
    return initial;
  }
  return stored;
}

export function updateTeamCapacity(teamName, patch) {
  const map = getCapacityMap();
  const prev = map[teamName] || {
    state: 'Open',
    openSlots: 4,
    nextSlotInDays: 1,
    time: '10:00',
    heldForHigh: 0,
    heldSlotInDays: 0,
    equivalent: 'Wellbeing Advisers',
  };
  const nextSlots = patch.openSlots !== undefined ? Number(patch.openSlots) : prev.openSlots;
  let state = patch.state || prev.state;
  if (patch.openSlots !== undefined && !patch.state) {
    state = nextSlots <= 0 ? 'Full' : nextSlots <= 3 ? 'Limited' : 'Open';
  }
  map[teamName] = {
    ...prev,
    ...patch,
    openSlots: nextSlots,
    state,
    nextSlotInDays: patch.nextSlotInDays !== undefined
      ? Number(patch.nextSlotInDays)
      : state === 'Full'
        ? Math.max(7, prev.nextSlotInDays || 10)
        : state === 'Limited'
          ? Math.min(5, Math.max(2, prev.nextSlotInDays || 3))
          : Math.min(2, prev.nextSlotInDays ?? 1),
    lastUpdated: new Date().toISOString(),
  };
  setItem(CAP_KEY, map);
  return map[teamName];
}

export function resetCapacity() {
  const initial = structuredClone(DEFAULT_CAPACITY);
  setItem(CAP_KEY, initial);
  return initial;
}
