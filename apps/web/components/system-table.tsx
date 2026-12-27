import { SYSTEMS } from '../lib/words';
import { Fold } from './ui/fold';
import { Section } from './ui/section';

const ALL = Object.values(SYSTEMS);
/** The order of the columns. */
const COLUMNS = ALL.map(({ name }) => name);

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

export function RunsOn() {
  return (
    <Section id="systems" title="What it runs on" grey>
      <ul className="grid gap-x-5 gap-y-8 text-center md:grid-cols-3">
        {ALL.map(({ name, needs }) => (
          <li key={name}>
            <h3>{name}</h3>
            <p className="mt-1 text-muted">{needs}</p>
          </li>
        ))}
      </ul>
      {/* The fold keeps text in a narrow column. The table uses the whole width, measured on this container. */}
      <div className="@container mt-12 sm:mt-16">
        <Fold id="what-works" title="What works on each system">
          <p>
            The three systems do not allow the same things. The app also has a page that tells you what works on your own
            computer.
          </p>
          <table className="block w-full text-left text-small md:w-[100cqw] md:table md:table-fixed">
            <thead className="sr-only md:not-sr-only md:table-header-group">
              <tr className="border-b-2 border-ink align-bottom">
                <th scope="col" className="w-[22%] py-3 pr-6 font-bold">
                  Part
                </th>
                {COLUMNS.map((system) => (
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
                      key={COLUMNS[index]}
                      className={`flex gap-4 py-1 md:table-cell md:py-4 md:pr-6 ${index > 0 && isSame(cells) ? 'max-md:sr-only' : ''}`}
                    >
                      <span aria-hidden="true" className="w-20 shrink-0 text-muted md:hidden">
                        {isSame(cells) ? 'All three' : COLUMNS[index]}
                      </span>
                      <span className="min-w-0">{cell}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Fold>
      </div>
    </Section>
  );
}
