'use client';

import { BUILT_IN_LOOKS } from '@deskmood/core';
import { useLook } from './look-provider';
import { Painting } from './painting';

/** The bar under the painted surface: eight looks, one of them worn by the page. */
export function LookPicker() {
  const { look: worn, chooseLook } = useLook();

  return (
    <fieldset className="gutter bg-on-paint pt-4 pb-5 text-paint [--ring:var(--paint)]">
      <legend className="float-left mb-3 w-full text-[0.9375rem] font-medium">
        Pick a look. The whole page changes, as your desktop would.
      </legend>
      <div className="clear-both grid grid-cols-4 gap-x-3 gap-y-3 sm:grid-cols-8 md:gap-x-4">
        {BUILT_IN_LOOKS.map((look) => (
          <label key={look.id} className="group cursor-pointer text-[0.875rem] leading-tight font-medium">
            <input
              type="radio"
              name="look"
              value={look.id}
              checked={look.id === worn.id}
              onChange={() => chooseLook(look.id)}
              className="peer sr-only"
            />
            <span className="block border-2 border-transparent p-[3px] peer-checked:border-paint peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-paint">
              <Painting look={look} width={160} height={84} className="block h-auto w-full" />
            </span>
            <span className="mt-1 block px-[5px] underline-offset-4 group-hover:underline peer-checked:underline">
              {look.name}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
