/** Legacy slash syntax defaults to ignore-case and never carries match position between messages. */
export function regexLiteral(pattern: string) {
  const match = /^\/(.+)\/([a-z]*)$/s.exec(pattern.trim());
  if (!match) return;
  return { body: match[1] ?? '', flags: (match[2] || 'i').replace(/[gy]/g, '') };
}
