// src/services/webPushService.ts
import { Platform } from 'react-native';
import { api } from './api';

const VAPID_PUBLIC_KEY = (process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY || '')

    .trim()
    .replace(/^["']|["']$/g, '');
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export type PushSetupResult =
  | { status: 'ENABLED' }
  | { status: 'IOS_NEEDS_HOME_SCREEN' }
  | { status: 'DENIED' }
  | { status: 'UNSUPPORTED' };
if (!VAPID_PUBLIC_KEY) throw new Error('Thiếu EXPO_PUBLIC_VAPID_PUBLIC_KEY');
export async function registerWebPushForCurrentDevice(): Promise<PushSetupResult> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return { status: 'UNSUPPORTED' };
  }

  const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true;

  // Trên iPhone, nếu mở bằng tab Safari thường thì hướng dẫn thêm ra màn hình chính trước
  if (isIos && !isStandalone) {
    return { status: 'IOS_NEEDS_HOME_SCREEN' };
  }

  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return { status: 'UNSUPPORTED' };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return { status: 'DENIED' };
  }

  const registration = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    });
  }

  await api.post('/api/v1/couples/push-subscribe', { subscription });
  return { status: 'ENABLED' };
}