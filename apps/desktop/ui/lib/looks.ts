import { BUILT_IN_LOOKS, DEFAULT_LOOK, lookSchema, type Look, type Settings } from '@deskmood/core';

export const isBuiltIn = (id: string): boolean => BUILT_IN_LOOKS.some((l) => l.id === id);

const newId = () => `custom-${crypto.randomUUID()}`;

export const copyOf = (look: Look): Look => ({ ...look, id: newId(), name: `${look.name.slice(0, 35)} copy` });

export const newLook = (): Look => ({ ...DEFAULT_LOOK, id: newId(), name: 'My look' });

/** Replaces the look with the same id, or adds it at the end. */
export const withLook = (looks: readonly Look[], look: Look): Look[] =>
  looks.some((l) => l.id === look.id) ? looks.map((l) => (l.id === look.id ? look : l)) : [...looks, look];

export const toggleFavourite = ({ favourites }: Pick<Settings, 'favourites'>, id: string): string[] =>
  favourites.includes(id) ? favourites.filter((f) => f !== id) : [...favourites, id];

export function lookProblem(look: Look): string | null {
  const checked = lookSchema.safeParse(look);
  if (checked.success) return null;
  const issue = checked.error.issues[0];
  if (issue?.path[0] === 'name') return 'Give the look a name of up to 40 characters.';
  return issue?.message ?? 'Something in this look is not valid.';
}
