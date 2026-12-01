export const C = {
  bg: '#FBF7F1', card: '#FFFFFF', ink: '#2A2118', sub: '#6F6254', line: '#EADFCF',
  brand: '#C2561F', brandSoft: '#F8E6D8', ok: '#2E8B57', warn: '#B45309', danger: '#B3261E', userBubble: '#C2561F', botBubble: '#FFFFFF',
};
export const R = { sm: 10, md: 16, lg: 24 };
export const initials = (n: string) => n.split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase();
export const stripMd = (t: string) => t.replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#+\s*/gm, '').replace(/^\s*[-*]\s+/gm, '• ');
