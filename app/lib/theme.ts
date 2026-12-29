// Colours from the Saarthi chariot logo: navy, gold and a lilac dawn.
export const C = {
  bg: '#F5F4FF', card: '#FFFFFF', ink: '#111A45', sub: '#565C7E', line: '#DCDDF3',
  brand: '#14246B', brandSoft: '#E6E8FB', gold: '#E9A520', goldSoft: '#FFF3D6', goldInk: '#7A4E00',
  ok: '#1F7A4D', warn: '#B45309', danger: '#B3261E', userBubble: '#14246B', botBubble: '#FFFFFF',
};
export const R = { sm: 10, md: 16, lg: 24 };
export const initials = (n: string) => n.split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase();
export const stripMd = (t: string) => t.replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#+\s*/gm, '').replace(/^\s*[-*]\s+/gm, '• ');
