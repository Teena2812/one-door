// Neutral notifications & channel fallback simulator
// Rule: Lock screen NEVER shows names, services, priority labels, or PHQ details.

import { getItem, setItem } from './storage.js';

const NOTIF_KEY = 'onedoor_notifications_v1';

function readList() {
  return getItem(NOTIF_KEY, []);
}

function writeList(list) {
  setItem(NOTIF_KEY, list.slice(0, 40));
}

export function sendNeutralNotification({ recipientId, caseId, channel = 'in-app', simulateFail = false }) {
  const list = readList();
  const entry = {
    id: `N-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    recipientId,
    caseId,
    lockScreenText: 'One Door: You have an update on your request.',
    channel,
    status: simulateFail ? 'failed-fallback-sms' : 'delivered',
    fallbackChannel: simulateFail ? (channel === 'in-app' ? 'email' : 'sms') : null,
    at: Date.now(),
  };
  list.unshift(entry);
  writeList(list);
  return entry;
}

export function listNotifications(recipientId = null) {
  const list = readList();
  return recipientId ? list.filter((n) => n.recipientId === recipientId) : list;
}
