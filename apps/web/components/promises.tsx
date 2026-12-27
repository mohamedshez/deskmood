const PROMISES = [
  {
    title: 'Nothing changes until you ask',
    detail: 'It starts with every widget and sound off, and your desktop as it was. Each part has its own switch.',
  },
  {
    title: 'Your old desktop comes back',
    detail:
      'Before its first change it records your wallpaper and your light or dark mode, and one button puts them back. The table below names the few wallpapers you would have to choose again yourself.',
  },
  {
    title: 'Nothing leaves your computer',
    detail: 'There is no analytics and no crash reporting. It goes online only when you press the button that checks for an update.',
  },
  { title: 'No account', detail: 'There is nothing to sign in to. Your settings are one file on your computer.' },
];

export function Promises() {
  return (
    <section aria-labelledby="promises" className="gutter border-t border-line py-20 md:py-28">
      <h2 id="promises">Your computer stays yours</h2>
      <ul className="mt-10">
        {PROMISES.map(({ title, detail }) => (
          <li key={title} className="grid gap-x-12 gap-y-2 border-t border-line py-6 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
            <h3 className="text-[clamp(1.375rem,1rem+1.6vw,2.25rem)] leading-[1.1] font-bold tracking-[-0.015em]">{title}</h3>
            <p className="max-w-[46ch] text-muted">{detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
