// ============================================================================
// BESPOKE WARM-OUTLINED PASTEL DUO-TONE INLINE SVG ICON REGISTRY
// Zero system emojis - every icon uses crisp hand-crafted vector paths.
// ============================================================================

const INK = '#3B2034';

function escapeAttr(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const ICONS = {
  paw: (c) => `
    <ellipse cx="12" cy="14.5" rx="5.2" ry="4.3" fill="${c || '#FF9EBB'}" stroke="${INK}" stroke-width="1.8"/>
    <ellipse cx="12" cy="15.2" rx="2.6" ry="1.9" fill="#FFE5EE"/>
    <circle cx="6.2" cy="9.5" r="2.1" fill="${c || '#FF9EBB'}" stroke="${INK}" stroke-width="1.7"/>
    <circle cx="10" cy="6.6" r="2.1" fill="${c || '#FF9EBB'}" stroke="${INK}" stroke-width="1.7"/>
    <circle cx="14.2" cy="6.6" r="2.1" fill="${c || '#FF9EBB'}" stroke="${INK}" stroke-width="1.7"/>
    <circle cx="17.8" cy="9.5" r="2.1" fill="${c || '#FF9EBB'}" stroke="${INK}" stroke-width="1.7"/>`,

  star: (c) => `
    <path d="M12 2.7l2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 16.6l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 2.7z" fill="${c || '#FFD166'}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M12 5.4l1.5 3.1 3.4.5-2.4 2.3" fill="none" stroke="#FFF9DB" stroke-width="1.4" stroke-linecap="round"/>`,

  heart: (c) => `
    <path d="M12 20.4s-7.4-4.7-8.8-9.5C2 7.4 4.6 4.4 7.9 4.4c1.9 0 3.3 1 4.1 2.2.8-1.2 2.2-2.2 4.1-2.2 3.3 0 5.9 3 4.7 6.5-1.4 4.8-8.8 9.5-8.8 9.5z" fill="${c || '#FF5D8F'}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M6.8 7.8c.5-.9 1.5-1.3 2.4-1.1" fill="none" stroke="#FFE5EE" stroke-width="1.6" stroke-linecap="round"/>`,

  heartEmpty: () => `
    <path d="M12 20.4s-7.4-4.7-8.8-9.5C2 7.4 4.6 4.4 7.9 4.4c1.9 0 3.3 1 4.1 2.2.8-1.2 2.2-2.2 4.1-2.2 3.3 0 5.9 3 4.7 6.5-1.4 4.8-8.8 9.5-8.8 9.5z" fill="#F4E6DE" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round" stroke-dasharray="2.6 2"/>`,

  pearl: (c) => `
    <path d="M12 2.4L17.4 8.2L15.8 16.8L12 20.6L8.2 16.8L6.6 8.2L12 2.4Z" fill="${c || '#9BF6FF'}" stroke="${INK}" stroke-width="1.65" stroke-linejoin="round"/>
    <path d="M12 2.4L14.8 8.6L12 15.6L9.2 8.6L12 2.4Z" fill="#FFF7FC" opacity="0.72"/>
    <path d="M6.6 8.2L9.2 8.6L8.2 16.8Z" fill="#FFAFCC" opacity="0.78"/>
    <path d="M17.4 8.2L14.8 8.6L15.8 16.8Z" fill="#CDB4DB" opacity="0.75"/>
    <path d="M7.6 15.2C9.2 18.6 14.8 18.6 16.4 15.2" fill="none" stroke="#E8B949" stroke-width="2.1" stroke-linecap="round"/>
    <circle cx="12" cy="19.8" r="1.4" fill="#FFD166" stroke="${INK}" stroke-width="1.1"/>
    <circle cx="10.4" cy="7.2" r="1.15" fill="#FFFFFF"/>`,

  token: (c) => `
    <circle cx="12" cy="12" r="8.2" fill="${c || '#FFD166'}" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="12" cy="12" r="5.6" fill="#FFE8A3" stroke="#E09F24" stroke-width="1.2"/>
    <path d="M12 7.5l1.3 2.7 3 .4-2.2 2.1.5 3L12 14.3l-2.6 1.4.5-3-2.2-2.1 3-.4L12 7.5z" fill="#FFFDF8" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>`,

  key: (c) => `
    <circle cx="8.2" cy="12" r="4.3" fill="${c || '#FFD166'}" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="8.2" cy="12" r="1.6" fill="#FFFDF8" stroke="${INK}" stroke-width="1.3"/>
    <path d="M12.3 12h8.2v3.1h-2.3v-1.6h-2v1.6h-1.8" fill="${c || '#FFD166'}" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,

  squishy: (c) => `
    <path d="M6.2 8.2L5 3.8l4 2.2h6l4-2.2-1.2 4.4c1.6 1.5 2.4 3.6 2.2 6-.3 3.7-3.6 6-8 6s-7.7-2.3-8-6c-.2-2.4.6-4.5 2.2-6z" fill="${c || '#FFC2D1'}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <circle cx="9" cy="12.5" r="1.2" fill="${INK}"/>
    <circle cx="15" cy="12.5" r="1.2" fill="${INK}"/>
    <circle cx="7" cy="14.5" r="1.3" fill="#FF7AA2" opacity="0.65"/>
    <circle cx="17" cy="14.5" r="1.3" fill="#FF7AA2" opacity="0.65"/>
    <path d="M10.7 14.3c.6.8 2 .8 2.6 0" fill="none" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>`,

  yuzu: (c) => `
    <circle cx="12" cy="13.2" r="7.1" fill="${c || '#FFA62B'}" stroke="${INK}" stroke-width="1.8"/>
    <ellipse cx="9.6" cy="10.8" rx="2.1" ry="1.3" transform="rotate(-25 9.6 10.8)" fill="#FFE599"/>
    <path d="M12 6.2c.2-1.6 1.4-2.8 3.5-3 .2 2-.8 3.3-3.5 3z" fill="#6BCB77" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`,

  fur: (c) => `
    <path d="M5.5 14c-.6-3.2 1.2-6.6 4.4-7.8l2.1 1.6 2.1-1.6c3.2 1.2 5 4.6 4.4 7.8-.7 3.5-3.4 5.5-6.5 5.5S6.2 17.5 5.5 14z" fill="${c || '#D49B6A'}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M8.5 12.2c1.2-1.3 5.8-1.3 7 0" fill="none" stroke="#FFF0DB" stroke-width="2" stroke-linecap="round"/>
    <path d="M9.5 15.5c1.5.9 3.5.9 5 0" fill="none" stroke="#875433" stroke-width="1.6" stroke-linecap="round"/>`,

  makeup: (c) => `
    <path d="M3.5 13.5c2.4-4 14.6-4 17 0-2.4 4-14.6 4-17 0z" fill="#FFFDF8" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M5.5 10.8c3.6-2.5 9.4-2.5 13 0" fill="none" stroke="${c || '#FF7EB9'}" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="12" cy="13.5" r="2.7" fill="${INK}"/>
    <circle cx="11.1" cy="12.6" r="0.9" fill="#FFFFFF"/>
    <path d="M6.4 9.5L4.8 7.5M10 8.5l-.6-2.2M14.2 8.5l.6-2.2M17.8 9.5l1.6-2" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>`,

  blush: (c) => `
    <circle cx="7.8" cy="13.2" r="4.1" fill="${c || '#FF8FAB'}" stroke="${INK}" stroke-width="1.7"/>
    <circle cx="16.2" cy="13.2" r="4.1" fill="${c || '#FF8FAB'}" stroke="${INK}" stroke-width="1.7"/>
    <circle cx="6.7" cy="11.9" r="1.1" fill="#FFFDF8"/>
    <circle cx="15.1" cy="11.9" r="1.1" fill="#FFFDF8"/>
    <path d="M12 6.2l.8 1.6 1.7.3-1.2 1.2.3 1.7-1.6-.8-1.6.8.3-1.7-1.2-1.2 1.7-.3L12 6.2z" fill="#FFD166" stroke="${INK}" stroke-width="1.2"/>`,

  hat: (c) => `
    <path d="M5.5 15c.4-4.2 3.1-7.2 6.5-7.2s6.1 3 6.5 7.2H5.5z" fill="${c || '#FFD166'}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M3.2 16c0-1.1 1-1.8 2.4-1.8h12.8c1.4 0 2.4.7 2.4 1.8s-1 1.8-2.4 1.8H5.6c-1.4 0-2.4-.7-2.4-1.8z" fill="#FF9EBB" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="12" cy="6.2" r="1.8" fill="#FFFDF8" stroke="${INK}" stroke-width="1.5"/>`,

  trail: (c) => `
    <path d="M4.5 16.5c3.5.5 5.6-1.8 7-5.5 1.1-2.8 3.2-4.8 7-5.2" fill="none" stroke="${c || '#72EFDD'}" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="6.5" cy="10.2" r="2.2" fill="#CAF0F8" stroke="${INK}" stroke-width="1.5"/>
    <circle cx="16.5" cy="15.2" r="1.9" fill="#FFAFCC" stroke="${INK}" stroke-width="1.5"/>
    <path d="M17.5 4.8l.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3.9-1.8z" fill="#FFD166" stroke="${INK}" stroke-width="1.2"/>`,

  waystone: (c) => `
    <path d="M8.2 19.5l1.2-12L12 3.8l2.6 3.7 1.2 12H8.2z" fill="${c || '#72EFDD'}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <rect x="6.5" y="18.2" width="11" height="2.8" rx="1.2" fill="#E5B789" stroke="${INK}" stroke-width="1.6"/>
    <path d="M12 8.2v6.4M9.8 11.4h4.4" stroke="#FFFDF8" stroke-width="1.7" stroke-linecap="round"/>`,

  questBang: (c) => `
    <circle cx="12" cy="12" r="8.6" fill="${c || '#FFD166'}" stroke="${INK}" stroke-width="1.8"/>
    <path d="M12 6.8v6.2" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="12" cy="16.6" r="1.4" fill="${INK}"/>`,

  cave: (c) => `
    <path d="M3.5 19.5l2.5-10L12 4.8l6 4.7 2.5 10H3.5z" fill="${c || '#B8A2D6'}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M8.6 19.5v-5.2a3.4 3.4 0 0 1 6.8 0v5.2H8.6z" fill="${INK}"/>
    <circle cx="11.2" cy="13.8" r="1.1" fill="#72EFDD"/>`,

  chest: (c) => `
    <rect x="4" y="9.5" width="16" height="9.8" rx="2.4" fill="${c || '#E5B789'}" stroke="${INK}" stroke-width="1.8"/>
    <path d="M4.5 10.5c0-3.2 2.5-5.3 7.5-5.3s7.5 2.1 7.5 5.3H4.5z" fill="#FFD166" stroke="${INK}" stroke-width="1.8"/>
    <path d="M4 11.5h16" stroke="${INK}" stroke-width="1.8"/>
    <rect x="10.2" y="10.2" width="3.6" height="4.2" rx="1" fill="#FFF3B0" stroke="${INK}" stroke-width="1.5"/>`,

  lock: (c) => `
    <path d="M8.2 10.5V7.8a3.8 3.8 0 0 1 7.6 0v2.7" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
    <rect x="5.8" y="10.5" width="12.4" height="9.2" rx="2.6" fill="${c || '#E5B789'}" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="12" cy="14.5" r="1.4" fill="${INK}"/>
    <path d="M12 15.5v1.8" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`,

  soundOn: (c) => `
    <path d="M4.5 9.8h3.6l4.7-3.8v12l-4.7-3.8H4.5V9.8z" fill="${c || '#72EFDD'}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M16 8.8c1.4 1.6 1.4 4.8 0 6.4M18.6 6.5c2.4 2.8 2.4 8.2 0 11" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`,

  soundOff: (c) => `
    <path d="M4.5 9.8h3.6l4.7-3.8v12l-4.7-3.8H4.5V9.8z" fill="${c || '#E5D4CE'}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M16.2 9.4l4.4 5.2M20.6 9.4l-4.4 5.2" stroke="#FF5D8F" stroke-width="2" stroke-linecap="round"/>`,

  fullscreen: (c) => `
    <path d="M4.8 9V5.4c0-.3.3-.6.6-.6H9M15 4.8h3.6c.3 0 .6.3.6.6V9M19.2 15v3.6c0 .3-.3.6-.6.6H15M9 19.2H5.4c-.3 0-.6-.3-.6-.6V15" fill="none" stroke="${c || INK}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`,

  map: (c) => `
    <path d="M3.8 6.4l5.4-2 5.6 2 5.4-2v13.2l-5.4 2-5.6-2-5.4 2V6.4z" fill="${c || '#FFF3D6'}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M9.2 4.4v13.2M14.8 6.4v13.2" stroke="${INK}" stroke-width="1.5" stroke-dasharray="2 2"/>
    <circle cx="12" cy="11.5" r="2.1" fill="#FF5D8F" stroke="${INK}" stroke-width="1.4"/>`,

  closet: (c) => `
    <ellipse cx="12" cy="9.2" rx="6.2" ry="6.8" fill="${c || '#FFD166'}" stroke="${INK}" stroke-width="1.7"/>
    <ellipse cx="12" cy="9.2" rx="4.3" ry="4.9" fill="#E8F9FF" stroke="${INK}" stroke-width="1.2"/>
    <path d="M9.6 7.4L12.4 5.8M9.8 10.6L14 7.8" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M10.4 15.6H13.6L13 20.6C12.8 21.4 11.2 21.4 11 20.6L10.4 15.6Z" fill="#FF9EBB" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
    <circle cx="12" cy="2.6" r="1.3" fill="#FF8FAB" stroke="${INK}" stroke-width="1.1"/>`,

  wand: (c) => `
    <path d="M4.2 19.8L13.6 10.4" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M4.2 19.8L13.6 10.4" stroke="${c || '#FF9EBB'}" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M15.4 3.4l1.2 2.7 2.9.4-2.1 2 .5 2.9-2.5-1.4-2.5 1.4.5-2.9-2.1-2 2.9-.4 1.2-2.7z" fill="#FFD166" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
    <circle cx="19.5" cy="12.6" r="1.2" fill="#9BF6FF" stroke="${INK}" stroke-width="1"/>
    <circle cx="9.6" cy="5.2" r="1.1" fill="#FFAFCC" stroke="${INK}" stroke-width="1"/>`,

  twirl: (c) => `
    <path d="M5.2 11.6A6.8 6.8 0 0 1 17.5 7.4" fill="none" stroke="${c || '#FFD166'}" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M15.2 4.6L18.2 7.5L14.5 8.8" fill="none" stroke="${c || '#FFD166'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M18.8 12.4A6.8 6.8 0 0 1 6.5 16.6" fill="none" stroke="${c || '#FFAFCC'}" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M8.8 19.4L5.8 16.5L9.5 15.2" fill="none" stroke="${c || '#FFAFCC'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,

  sparkles: (c) => `
    <path d="M12 3.2l1.6 4.4 4.4 1.6-4.4 1.6L12 15.2l-1.6-4.4L6 9.2l4.4-1.6L12 3.2z" fill="${c || '#FFD166'}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M18 14l.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8.8-2.1z" fill="#FF9EBB" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>
    <circle cx="6.2" cy="17.2" r="1.4" fill="#72EFDD" stroke="${INK}" stroke-width="1.3"/>`,

  gamepadA: (c) => `
    <circle cx="12" cy="12" r="8.6" fill="${c || '#58C97E'}" stroke="${INK}" stroke-width="1.8"/>
    <path d="M9.2 15.6L12 8l2.8 7.6M10.1 13.4h3.8" fill="none" stroke="#FFFDF8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,

  gamepadB: (c) => `
    <circle cx="12" cy="12" r="8.6" fill="${c || '#FF5D8F'}" stroke="${INK}" stroke-width="1.8"/>
    <path d="M9.4 8.3h3.2a1.8 1.8 0 0 1 0 3.6H9.4V8.3zm0 3.6h3.6a1.9 1.9 0 0 1 0 3.8H9.4v-3.8z" fill="none" stroke="#FFFDF8" stroke-width="1.9" stroke-linejoin="round"/>`,

  gamepadX: (c) => `
    <circle cx="12" cy="12" r="8.6" fill="${c || '#48BFE3'}" stroke="${INK}" stroke-width="1.8"/>
    <path d="M9.2 8.8l5.6 6.4M14.8 8.8l-5.6 6.4" stroke="#FFFDF8" stroke-width="2.1" stroke-linecap="round"/>`,

  gamepadY: (c) => `
    <circle cx="12" cy="12" r="8.6" fill="${c || '#FFD166'}" stroke="${INK}" stroke-width="1.8"/>
    <path d="M9 8.6l3 3.8 3-3.8M12 12.4v3.4" fill="none" stroke="${INK}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`,

  gamepadLB: (c) => `
    <rect x="3" y="6.8" width="18" height="10.4" rx="4.5" fill="${c || '#E5B789'}" stroke="${INK}" stroke-width="1.8"/>
    <path d="M7.6 9.5v5h2.7M12.6 9.5h2a1.2 1.2 0 0 1 0 2.4h-2v-2.4zm0 2.4h2.2a1.3 1.3 0 0 1 0 2.6h-2.2v-2.6z" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`,

  gamepadRB: (c) => `
    <rect x="3" y="6.8" width="18" height="10.4" rx="4.5" fill="${c || '#E5B789'}" stroke="${INK}" stroke-width="1.8"/>
    <path d="M7.4 14.5v-5h2a1.4 1.4 0 0 1 0 2.7h-2m1.8 0l1.4 2.3M13 9.5h2a1.2 1.2 0 0 1 0 2.4h-2v-2.4zm0 2.4h2.2a1.3 1.3 0 0 1 0 2.6H13v-2.6z" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`,

  gamepadRT: (c) => `
    <path d="M5 6.5h14l-1.3 9.5c-.3 1.5-1.5 2.4-3.1 2.4H9.4c-1.6 0-2.8-.9-3.1-2.4L5 6.5z" fill="${c || '#FFAFCC'}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M7.8 14.2v-4.6h1.8a1.3 1.3 0 0 1 0 2.5H7.8m1.6 0l1.2 2.1M12.8 9.6h3.2M14.4 9.6v4.6" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`,

  trophy: (c) => `
    <path d="M7.5 5h9v4.6a4.5 4.5 0 0 1-9 0V5z" fill="${c || '#FFD166'}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M7.5 6.5H4.8c0 2.8 1.2 4 2.7 4.2M16.5 6.5h2.7c0 2.8-1.2 4-2.7 4.2" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>
    <path d="M12 14.1v3.1M8.5 19.2h7" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
    <rect x="8.8" y="17.2" width="6.4" height="2" rx="0.8" fill="#E5B789" stroke="${INK}" stroke-width="1.4"/>`,

  gacha: (c) => `
    <circle cx="12" cy="11.8" r="7.6" fill="#FFFDF8" stroke="${INK}" stroke-width="1.8"/>
    <path d="M4.4 11.8h15.2a7.6 7.6 0 0 1-15.2 0z" fill="${c || '#FF8FAB'}" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="12" cy="11.8" r="2.1" fill="#FFD166" stroke="${INK}" stroke-width="1.5"/>
    <circle cx="9.2" cy="7.8" r="1.4" fill="#CAF0F8"/>`,

  clam: (c) => `
    <path d="M4.2 14.5c0-4.6 3.5-8.1 7.8-8.1s7.8 3.5 7.8 8.1c0 2-1.4 3.6-3.6 3.6H7.8c-2.2 0-3.6-1.6-3.6-3.6z" fill="${c || '#FFC8DD'}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M12 6.8v9.5M8.4 7.7l1.8 8.6M15.6 7.7l-1.8 8.6" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/>
    <circle cx="12" cy="14.5" r="2" fill="#FFFDF8" stroke="${INK}" stroke-width="1.3"/>`,

  wheel: (c) => `
    <circle cx="12" cy="12.4" r="7.8" fill="${c || '#FFD166'}" stroke="${INK}" stroke-width="1.8"/>
    <path d="M12 4.6v15.6M4.2 12.4h15.6M6.5 6.9l11 11M17.5 6.9l-11 11" stroke="${INK}" stroke-width="1.3"/>
    <circle cx="12" cy="12.4" r="2.2" fill="#FF5D8F" stroke="${INK}" stroke-width="1.5"/>
    <path d="M12 2.4l1.8 3h-3.6L12 2.4z" fill="#FF5D8F" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>`,

  toy: (c) => `
    <path d="M7.4 13.5c0-3.2 2.2-5.4 5.1-5.4 2.1 0 3.7 1.1 4.4 2.7l2.5-.6c-.4 1.6-1.1 2.4-2.1 2.8.1 3.3-2 5.4-5.2 5.4-2.8 0-4.7-2-4.7-4.9z" fill="${c || '#FFD166'}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <circle cx="10.8" cy="11.2" r="1.1" fill="${INK}"/>
    <path d="M5.2 12.6l2.3-.7v1.8l-2.3-.1z" fill="#FF9F1C" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`,

  // Supporting UI & species silhouettes
  compass: (c) => `
    <circle cx="12" cy="12" r="8.2" fill="#FFFDF8" stroke="${INK}" stroke-width="1.8"/>
    <path d="M12 5.5l2.2 6.5L12 18.5 9.8 12 12 5.5z" fill="${c || '#FF5D8F'}" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`,

  pin: (c) => `
    <path d="M12 20.5s-5.6-5.2-5.6-9.5a5.6 5.6 0 0 1 11.2 0c0 4.3-5.6 9.5-5.6 9.5z" fill="${c || '#FF5D8F'}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <circle cx="12" cy="10.8" r="2.1" fill="#FFFDF8" stroke="${INK}" stroke-width="1.4"/>`,

  check: (c) => `
    <path d="M5.2 12.6l4.4 4.4 9.2-9.6" fill="none" stroke="${c || '#2E9755'}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`,

  close: (c) => `
    <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="${c || INK}" stroke-width="2.4" stroke-linecap="round"/>`,

  zoom: (c) => `
    <circle cx="10.8" cy="10.8" r="5.8" fill="${c || '#CAF0F8'}" stroke="${INK}" stroke-width="1.8"/>
    <path d="M15.2 15.2l4.2 4.2M8.8 10.8h4M10.8 8.8v4" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`,

  rotate: (c) => `
    <path d="M5.5 11.5a6.5 6.5 0 1 1 2.2 5.1" fill="none" stroke="${c || INK}" stroke-width="2" stroke-linecap="round"/>
    <path d="M4.2 8.2l1.3 3.5 3.4-.9" fill="none" stroke="${c || INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,

  settings: (c) => `
    <circle cx="12" cy="12" r="6.8" fill="${c || '#E5B789'}" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="12" cy="12" r="2.5" fill="#FFFDF8" stroke="${INK}" stroke-width="1.6"/>
    <path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6L18 18M18 6l-1.4 1.4M7.4 16.6L6 18" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`,

  save: (c) => `
    <path d="M5 4.8h11.5L19 7.3V19a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.8z" fill="${c || '#BDE0FE'}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <rect x="8" y="4.8" width="6.2" height="4.4" fill="#FFFDF8" stroke="${INK}" stroke-width="1.4"/>
    <rect x="7.5" y="13" width="9" height="5" rx="1" fill="#FFFDF8" stroke="${INK}" stroke-width="1.4"/>`,

  dust: (c) => `
    <path d="M12 3.8l1.8 4.4 4.6.6-3.4 3.2.8 4.6-3.8-2.2-3.8 2.2.8-4.6L5.6 8.8l4.6-.6L12 3.8z" fill="${c || '#F4A4FF'}" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round"/>
    <circle cx="6.2" cy="18" r="1.4" fill="#FFD166" stroke="${INK}" stroke-width="1.2"/>
    <circle cx="17.8" cy="17.8" r="1.4" fill="#72EFDD" stroke="${INK}" stroke-width="1.2"/>`,

  arrowRight: (c) => `
    <path d="M5 12h13M13.5 7l5 5-5 5" fill="none" stroke="${c || INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,

  capy: (c) => `
    <circle cx="7.4" cy="7.8" r="2.2" fill="#875433" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="16.6" cy="7.8" r="2.2" fill="#875433" stroke="${INK}" stroke-width="1.6"/>
    <ellipse cx="12" cy="13.2" rx="7.6" ry="6.2" fill="${c || '#F9A8C9'}" stroke="${INK}" stroke-width="1.8"/>
    <ellipse cx="12" cy="14.5" rx="4.2" ry="3.1" fill="#E3B891"/>
    <ellipse cx="12" cy="12.7" rx="1.6" ry="1.1" fill="${INK}"/>
    <circle cx="8.6" cy="11.2" r="1.1" fill="${INK}"/>
    <circle cx="15.4" cy="11.2" r="1.1" fill="${INK}"/>
    <circle cx="12" cy="6.2" r="2.2" fill="#FF9F1C" stroke="${INK}" stroke-width="1.5"/>`,

  cat: (c) => ICONS.squishy(c || '#FF9EBB'),
  bunny: (c) => `
    <ellipse cx="8.8" cy="6.6" rx="2.1" ry="4.5" fill="${c || '#FFC2D1'}" stroke="${INK}" stroke-width="1.6"/>
    <ellipse cx="15.2" cy="6.6" rx="2.1" ry="4.5" fill="${c || '#FFC2D1'}" stroke="${INK}" stroke-width="1.6"/>
    <ellipse cx="12" cy="14.4" rx="7.2" ry="5.8" fill="${c || '#FFC2D1'}" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="9.4" cy="13.6" r="1.1" fill="${INK}"/><circle cx="14.6" cy="13.6" r="1.1" fill="${INK}"/>
    <circle cx="12" cy="15" r="1" fill="#FF4D88"/>`,
  frog: (c) => `
    <circle cx="8.2" cy="8.4" r="2.6" fill="${c || '#95F2D9'}" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="15.8" cy="8.4" r="2.6" fill="${c || '#95F2D9'}" stroke="${INK}" stroke-width="1.6"/>
    <ellipse cx="12" cy="14.2" rx="7.8" ry="5.6" fill="${c || '#95F2D9'}" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="8.2" cy="8.4" r="1.1" fill="${INK}"/><circle cx="15.8" cy="8.4" r="1.1" fill="${INK}"/>
    <path d="M9.4 15c1.5 1.1 3.7 1.1 5.2 0" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>`,
  bear: (c) => `
    <circle cx="7" cy="7.8" r="2.5" fill="${c || '#D0A9F5'}" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="17" cy="7.8" r="2.5" fill="${c || '#D0A9F5'}" stroke="${INK}" stroke-width="1.6"/>
    <ellipse cx="12" cy="13.6" rx="7.4" ry="6.1" fill="${c || '#D0A9F5'}" stroke="${INK}" stroke-width="1.8"/>
    <ellipse cx="12" cy="15" rx="3.2" ry="2.2" fill="#FFF5FB"/>
    <circle cx="9.2" cy="12.5" r="1.1" fill="${INK}"/><circle cx="14.8" cy="12.5" r="1.1" fill="${INK}"/>`,
  panda: (c) => `
    <circle cx="7" cy="7.8" r="2.5" fill="#5A189A" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="17" cy="7.8" r="2.5" fill="#5A189A" stroke="${INK}" stroke-width="1.6"/>
    <ellipse cx="12" cy="13.6" rx="7.4" ry="6.1" fill="${c || '#E5D4FF'}" stroke="${INK}" stroke-width="1.8"/>
    <ellipse cx="9.2" cy="12.5" rx="1.9" ry="2.2" fill="#5A189A"/><ellipse cx="14.8" cy="12.5" rx="1.9" ry="2.2" fill="#5A189A"/>
    <circle cx="9.2" cy="12.2" r="0.8" fill="#FFF"/><circle cx="14.8" cy="12.2" r="0.8" fill="#FFF"/>`,
  duck: (c) => `
    <ellipse cx="12" cy="13.4" rx="7.3" ry="6.3" fill="${c || '#FFE97F'}" stroke="${INK}" stroke-width="1.8"/>
    <ellipse cx="12" cy="15" rx="3.4" ry="1.8" fill="#FF9F1C" stroke="${INK}" stroke-width="1.4"/>
    <circle cx="9" cy="11.6" r="1.1" fill="${INK}"/><circle cx="15" cy="11.6" r="1.1" fill="${INK}"/>`,
  octo: (c) => `
    <circle cx="12" cy="11.2" r="6.8" fill="${c || '#9BF6FF'}" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="6.8" cy="18" r="2" fill="#FF70A6" stroke="${INK}" stroke-width="1.4"/>
    <circle cx="12" cy="18.6" r="2" fill="#FF70A6" stroke="${INK}" stroke-width="1.4"/>
    <circle cx="17.2" cy="18" r="2" fill="#FF70A6" stroke="${INK}" stroke-width="1.4"/>
    <circle cx="9.4" cy="10.8" r="1.1" fill="${INK}"/><circle cx="14.6" cy="10.8" r="1.1" fill="${INK}"/>`,
  seal: (c) => `
    <ellipse cx="12" cy="13.6" rx="7.8" ry="5.8" fill="${c || '#FFD6A5'}" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="9" cy="12" r="1.1" fill="${INK}"/><circle cx="15" cy="12" r="1.1" fill="${INK}"/>
    <circle cx="12" cy="13.6" r="1.3" fill="${INK}"/>
    <path d="M8.5 14.5h-2.2M15.5 14.5h2.2" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/>`,
  narwhal: (c) => `
    <path d="M12 3.2l1.6 5.2h-3.2L12 3.2z" fill="#FFD166" stroke="${INK}" stroke-width="1.5"/>
    <ellipse cx="12" cy="14" rx="7.4" ry="5.8" fill="${c || '#A0C4FF'}" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="9" cy="13.2" r="1.1" fill="${INK}"/><circle cx="15" cy="13.2" r="1.1" fill="${INK}"/>`,
  unicorn: (c) => `
    <path d="M12 3l1.7 5.2h-3.4L12 3z" fill="#FFD166" stroke="${INK}" stroke-width="1.5"/>
    <ellipse cx="12" cy="14" rx="7.2" ry="5.8" fill="${c || '#FFCCF9'}" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="9" cy="13" r="1.1" fill="${INK}"/><circle cx="15" cy="13" r="1.1" fill="${INK}"/>`,
  fox: (c) => `
    <path d="M6.2 9L5 3.6l4.6 3.1h4.8L19 3.6 17.8 9c1.5 1.5 2.2 3.4 2 5.4-.3 3.4-3.5 5.6-7.8 5.6s-7.5-2.2-7.8-5.6c-.2-2 .5-3.9 2-5.4z" fill="${c || '#C77DFF'}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <circle cx="9" cy="13" r="1.1" fill="${INK}"/><circle cx="15" cy="13" r="1.1" fill="${INK}"/>
    <circle cx="12" cy="15.2" r="1.2" fill="${INK}"/>`,
  axolotl: (c) => `
    <path d="M4.2 10l2.6 1.2M3.6 13h3M4.2 16l2.6-1.2M19.8 10l-2.6 1.2M20.4 13h-3M19.8 16l-2.6-1.2" stroke="#FFD166" stroke-width="2" stroke-linecap="round"/>
    <ellipse cx="12" cy="13.5" rx="6.6" ry="5.8" fill="${c || '#FFAFCC'}" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="9.2" cy="12.5" r="1.1" fill="${INK}"/><circle cx="14.8" cy="12.5" r="1.1" fill="${INK}"/>`,
  dikdik: (c) => `
    <ellipse cx="7.4" cy="7.2" rx="2.0" ry="3.8" transform="rotate(-18 7.4 7.2)" fill="${c || '#D8A47F'}" stroke="${INK}" stroke-width="1.6"/>
    <ellipse cx="16.6" cy="7.2" rx="2.0" ry="3.8" transform="rotate(18 16.6 7.2)" fill="${c || '#D8A47F'}" stroke="${INK}" stroke-width="1.6"/>
    <path d="M10.2 5.4l-.6-2.2M13.8 5.4l.6-2.2" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>
    <ellipse cx="12" cy="13.6" rx="6.5" ry="5.8" fill="${c || '#D8A47F'}" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="9.3" cy="12.4" r="1.9" fill="#FFF7EE"/><circle cx="14.7" cy="12.4" r="1.9" fill="#FFF7EE"/>
    <circle cx="9.3" cy="12.4" r="1.15" fill="${INK}"/><circle cx="14.7" cy="12.4" r="1.15" fill="${INK}"/>
    <ellipse cx="12" cy="15.8" rx="2.1" ry="1.5" fill="#4A322E"/>`
};

const PAINTED_ICONS = new Set([
  'heart', 'pearl', 'token', 'key', 'yuzu', 'map', 'closet', 'waystone',
  'trophy', 'chest', 'questBang', 'sparkles', 'fur', 'makeup', 'blush', 'hat', 'dikdik'
]);

export function speciesIconName(species) {
  const s = String(species || 'capy');
  return ICONS[s] ? s : 'squishy';
}

export function iconSvg(name = 'sparkles', opts = {}) {
  const size = Math.max(10, Number(opts.size) || 20);
  if (PAINTED_ICONS.has(name)) {
    const px = Math.round(size * 1.12);
    const cls = opts.className ? `ui-icon-img ${escapeAttr(opts.className)}` : 'ui-icon-img';
    return `<img class="${cls}" src="./assets/capy/ui/icons/${escapeAttr(name)}.png" width="${px}" height="${px}" alt="" aria-hidden="true" draggable="false" data-icon="${escapeAttr(name)}">`;
  }
  const cls = opts.className ? ` class="${escapeAttr(opts.className)}"` : '';
  const color = opts.color ? escapeAttr(opts.color) : '';
  const fn = ICONS[name] || ICONS.sparkles;
  return `<svg${cls} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true" data-icon="${escapeAttr(name)}">${fn(color)}</svg>`;
}
