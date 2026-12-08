import { ChartIcon, GearIcon, MoonIcon, SunIcon } from './Icons';

export type Tab = 'today' | 'checkin' | 'week' | 'settings';

const TABS: { id: Tab; label: string; Icon: typeof SunIcon }[] = [
  { id: 'today', label: 'Today', Icon: SunIcon },
  { id: 'checkin', label: 'Check-in', Icon: MoonIcon },
  { id: 'week', label: 'Week', Icon: ChartIcon },
  { id: 'settings', label: 'Settings', Icon: GearIcon },
];

export function TabBar({ tab, onTab, badge }: { tab: Tab; onTab(t: Tab): void; badge?: boolean }) {
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map(({ id, label, Icon }) => (
        <a
          key={id}
          href={`#${id}`}
          className={`tab ${tab === id ? 'on' : ''}`}
          aria-current={tab === id ? 'page' : undefined}
          onClick={(e) => {
            e.preventDefault();
            onTab(id);
          }}
        >
          <Icon />
          {label}
          {id === 'checkin' && badge && <i className="badge" aria-label="Check-in waiting" />}
        </a>
      ))}
    </nav>
  );
}
