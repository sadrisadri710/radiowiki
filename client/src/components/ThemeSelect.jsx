import { useState } from 'react';
import { THEMES, getTheme, setTheme } from '../theme.js';

export default function ThemeSelect() {
  const [value, setValue] = useState(getTheme());
  return (
    <select className="theme-select" value={value} title="Tema" aria-label="Tema"
      onChange={(e) => { setValue(e.target.value); setTheme(e.target.value); }}>
      {THEMES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select>
  );
}
