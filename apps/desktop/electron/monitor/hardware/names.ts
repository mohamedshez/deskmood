/** Names and makers as Windows, macOS and Linux write them, tidied by their shape. There is no list of models here. */

const spaced = (name: string): string => name.replace(/\s+/g, ' ').trim();
const withoutMarks = (name: string): string => spaced(name.replace(/\((?:r|tm|c)\)|[®™©]/gi, ''));

/**
 * "Intel(R) Core(TM) i7-8700K CPU @ 3.70GHz" becomes "Intel Core i7-8700K".
 * A name that does not start the way Intel and AMD write theirs is shown as it came.
 */
export function tidyProcessor(name: string): string {
  const marked = withoutMarks(name).replace(/^\d+(?:st|nd|rd|th) Gen (?=Intel )/i, '');
  if (!/^(?:Intel|AMD) /i.test(marked)) return spaced(name);
  const short = spaced(
    marked
      .replace(/\s*@\s*[\d.,]+\s*[GM]Hz.*$/i, '')
      .replace(/\s+(?:with|w\/)\s+(?:AMD\s+)?Radeon\b.*$/i, '')
      .replace(/\s+Radeon\b.*\bCompute Cores\b.*$/i, '')
      .replace(/\s+(?:\d+|[a-z]+)-Cores?(?:\s+Processor)?$/i, '')
      .replace(/\s+Processor$/i, '')
      .replace(/\s+CPU(?=\s|$)/gi, ''),
  );
  // "AMD Processor" would leave only the maker.
  return short.includes(' ') ? short : marked;
}

export const tidyGraphics = (name: string): string => withoutMarks(name);

const MAKERS: readonly [RegExp, string][] = [
  [/\bnvidia\b/i, 'NVIDIA'],
  [/genuineintel|\bintel\b/i, 'Intel'],
  [/authenticamd|advanced micro devices|\bamd\b|\bati\b/i, 'AMD'],
  [/\bapple\b/i, 'Apple'],
  [/\bmicrosoft\b/i, 'Microsoft'],
  [/\bqualcomm\b/i, 'Qualcomm'],
];

/** The maker, from what the system says and otherwise from the name. An unknown maker is shown as it came. */
export function makerOf(stated: string | null | undefined, name = ''): string | null {
  // Windows writes "(Standard display types)" when it does not know the maker.
  const said = /^\(.*\)$/.test(stated?.trim() ?? '') ? '' : withoutMarks(stated ?? '');
  const known = (text: string) => MAKERS.find(([pattern]) => pattern.test(text))?.[1];
  return known(said) ?? (said || known(name) || null);
}

/** Some names state the base speed: "@ 3.70GHz". */
export function statedMhz(name: string): number | null {
  const found = /@\s*([\d.]+)\s*([GM])Hz/i.exec(name);
  const speed = Number(found?.[1]) * (found?.[2]?.toUpperCase() === 'G' ? 1000 : 1);
  return speed > 0 ? Math.round(speed) : null;
}

/** Graphics made by software for a virtual machine, a remote session or an extra screen. */
export const isVirtualName = (name: string): boolean =>
  /\bvirtual|\bremote display|\bhyper-v\b|\bvmware\b|\bvirtualbox\b|\bparallels\b|\bqxl\b|\bvirtio\b|\bcitrix\b|\bindirect display\b/i.test(name);

/** What Windows draws with when there is no graphics card to use. */
export const isSoftwareName = (name: string): boolean => /\bbasic render\b/i.test(name);
