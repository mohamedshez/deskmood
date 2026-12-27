const SYSTEMS = ['macOS', 'Windows', 'Ubuntu'] as const;

type Row = { part: string; cells: readonly [string, string, string] };

const ROWS: Row[] = [
  {
    part: 'Wallpaper',
    cells: ['Every screen, on the desktop space you can see', 'The same picture on every screen', 'Every screen, on the GNOME desktop'],
  },
  {
    part: 'Light or dark mode',
    cells: [
      'Yes, after you allow it to control System Events',
      'Yes, for apps and the taskbar',
      'Yes, for apps that follow the GNOME setting',
    ],
  },
  { part: 'Widgets', cells: ['Yes', 'Yes', 'Yes, through XWayland'] },
  { part: 'Sounds and rules', cells: ['Yes', 'Yes', 'Yes'] },
  { part: 'Processor, memory, disks and network', cells: ['Yes', 'Yes', 'Yes'] },
  {
    part: 'Processor and graphics names and details',
    cells: ['Yes', 'Yes, for Intel, AMD and others', 'Yes'],
  },
  {
    part: 'Graphics use',
    cells: ['Only if the computer reports it', 'Only if the driver reports it', 'Only if the driver reports it'],
  },
  {
    part: 'Temperatures',
    cells: ['Only if the computer reports them', 'Graphics only, if the driver reports it', 'Only if the computer reports them'],
  },
  {
    part: 'Putting the original desktop back',
    cells: [
      'Yes, except a moving wallpaper, which you choose again',
      'Yes, except a slideshow, Spotlight or different pictures per screen, which you choose again',
      'Yes',
    ],
  },
];

/** On a narrow screen, three equal answers are shown once. */
const isSame = (cells: Row['cells']) => new Set(cells).size === 1;

export function SystemTable() {
  return (
    <section aria-labelledby="systems" className="gutter border-t border-line py-20 md:py-28">
      <h2 id="systems">What works where</h2>
      <p className="mt-5 max-w-[62ch]">
        The three systems do not allow the same things. The app also has a page that tells you what works on your own
        computer.
      </p>
      <table className="mt-10 block w-full text-left md:table md:table-fixed">
        <thead className="sr-only md:not-sr-only md:table-header-group">
          <tr className="border-b-2 border-ink align-bottom">
            <th scope="col" className="w-[22%] py-3 pr-6 font-bold">
              Part
            </th>
            {SYSTEMS.map((system) => (
              <th key={system} scope="col" className="py-3 pr-6 font-bold">
                {system}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block md:table-row-group">
          {ROWS.map(({ part, cells }) => (
            <tr key={part} className="block border-b border-line py-4 align-top md:table-row">
              <th scope="row" className="block pb-1 font-semibold md:table-cell md:py-4 md:pr-6">
                {part}
              </th>
              {cells.map((cell, index) => (
                <td
                  key={SYSTEMS[index]}
                  className={`flex gap-4 py-1 md:table-cell md:py-4 md:pr-6 ${index > 0 && isSame(cells) ? 'max-md:sr-only' : ''}`}
                >
                  <span aria-hidden="true" className="w-20 shrink-0 text-muted md:hidden">
                    {isSame(cells) ? 'All three' : SYSTEMS[index]}
                  </span>
                  <span className="min-w-0">{cell}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
