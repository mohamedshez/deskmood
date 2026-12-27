import { Card } from './ui/card';
import { Section } from './ui/section';

export function Promises() {
  return (
    <Section id="promises" title="Your computer stays yours">
      <ul className="grid gap-4 sm:gap-5 md:grid-cols-3">
        <Card as="li" title="Changes nothing without you">
          <p className="text-muted">
            It starts with every widget and sound off, and your desktop as it was. Each part has its own switch.
          </p>
        </Card>
        <Card as="li" title="Puts it all back">
          <p className="text-muted">
            It records your wallpaper and your light or dark mode before its first change. One button puts them back,
            except{' '}
            <a href="#what-works" className="link">
              a few wallpapers
            </a>{' '}
            you choose again yourself.
          </p>
        </Card>
        <Card as="li" title="Stays on your computer">
          <p className="text-muted">
            The app has no account, no analytics and no crash reporting. It goes online only when you press the button
            that checks for an update.
          </p>
        </Card>
      </ul>
    </Section>
  );
}
