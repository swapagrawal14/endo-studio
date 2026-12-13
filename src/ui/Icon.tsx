/** Material Symbols (icon font, subset). No SVG anywhere in the app. */
export function Icon({ name, fill = false, size }: { name: string; fill?: boolean; size?: number }) {
  return (
    <span className={`ms${fill ? ' fill' : ''}`} aria-hidden="true" style={size ? { fontSize: size } : undefined}>
      {name}
    </span>
  );
}
