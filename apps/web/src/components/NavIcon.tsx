const PATHS = {
  play: ['M8 5l11 7-11 7z'],
  profile: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 20c1-4 4-6 8-6s7 2 8 6'],
  friends: [
    'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
    'M2 19c.7-3.5 3.2-5 7-5s6.3 1.5 7 5',
    'M16 4.5a3.5 3.5 0 0 1 0 6.5',
    'M18 14.5c2.2.6 3.6 2 4 4.5',
  ],
  watch: [
    'M2 12c2.5-4.5 6-7 10-7s7.5 2.5 10 7c-2.5 4.5-6 7-10 7s-7.5-2.5-10-7z',
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  ],
  laws: ['M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z', 'M5 17a3 3 0 0 1 3-3h11', 'M9 8h6'],
  learn: ['M2 9l10-5 10 5-10 5z', 'M6 11.5v5c2 2 4 3 6 3s4-1 6-3v-5', 'M22 9v6'],
  admin: ['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z'],
  settings: [
    'M4 7h9',
    'M17 7h3',
    'M4 17h3',
    'M11 17h9',
    'M15 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    'M9 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  ],
} as const;

export type NavIconName = keyof typeof PATHS;

/** Line icons drawn for this project. Decorative: the link text is the accessible name. */
export function NavIcon({ name }: { readonly name: NavIconName }) {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
