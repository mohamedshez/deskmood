import type { Platform } from '@deskmood/core';

export const NOT_REPORTED = 'Not reported by this computer';

export const percent = (value: number): string => `${Math.round(value)}%`;

const MIB = 1024 ** 2;
const GIB = 1024 ** 3;
const oneDecimal = (value: number) => (value >= 100 ? Math.round(value) : Math.round(value * 10) / 10).toString();

/** Memory is sold in binary units on every system. Small amounts, such as a cache, get a smaller unit. */
export function memorySize(bytes: number): string {
  if (bytes >= GIB) return `${oneDecimal(bytes / GIB)} GB`;
  return bytes > 0 && bytes < MIB ? `${oneDecimal(bytes / 1024)} KB` : `${oneDecimal(bytes / MIB)} MB`;
}

/** Disk sizes follow the system's own file manager: Windows counts in 1024s, the others in 1000s. */
export function diskSize(bytes: number, platform: Platform): string {
  const step = platform === 'windows' ? 1024 : 1000;
  const gb = bytes / step ** 3;
  return gb >= step ? `${oneDecimal(gb / step)} TB` : `${oneDecimal(gb)} GB`;
}

export function rate(bytesPerSecond: number): string {
  if (bytesPerSecond < 1000) return `${Math.round(bytesPerSecond)} B/s`;
  if (bytesPerSecond < 1_000_000) return `${Math.round(bytesPerSecond / 1000)} kB/s`;
  return `${(bytesPerSecond / 1_000_000).toFixed(1)} MB/s`;
}

export const fileSize = (bytes: number): string => `${Math.round(bytes / 1_000_000)} MB`;

export function duration(seconds: number): string {
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days) return `${days} d ${hours} h`;
  return hours ? `${hours} h ${minutes} min` : `${minutes} min`;
}

export function countdown(milliseconds: number): string {
  const left = Math.max(0, Math.ceil(milliseconds / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(left / 3600);
  const rest = `${pad(Math.floor((left % 3600) / 60))}:${pad(left % 60)}`;
  return hours ? `${hours}:${rest}` : rest;
}

export function clock(at: Date, use24h: boolean): { time: string; suffix: string } {
  const minutes = String(at.getMinutes()).padStart(2, '0');
  const hours = at.getHours();
  if (use24h) return { time: `${String(hours).padStart(2, '0')}:${minutes}`, suffix: '' };
  return { time: `${hours % 12 || 12}:${minutes}`, suffix: hours < 12 ? 'am' : 'pm' };
}

export const longDate = (at: Date): string =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).format(at);

export const dateAndTime = (iso: string): string =>
  new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(iso));

/** The last part of a path, so the interface never shows the user's folders. */
export const fileName = (path: string): string => path.split(/[\\/]/).at(-1) ?? path;
