import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };

const svg = (size = 18): SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'currentColor',
  'aria-hidden': true,
});

export const FacebookIcon = ({ size, ...p }: P) => (
  <svg {...svg(size)} {...p}>
    <path d="M14 8.5V6.6c0-.8.2-1.3 1.4-1.3H17V2.2C16.7 2.1 15.7 2 14.6 2 12.2 2 10.6 3.4 10.6 6.1v2.4H8v3.4h2.6V22H14V11.9h2.7l.4-3.4z" />
  </svg>
);

export const InstagramIcon = ({ size, ...p }: P) => (
  <svg {...svg(size)} {...p} fill="none" stroke="currentColor" strokeWidth="1.8">
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.5" cy="6.5" r="0.9" fill="currentColor" stroke="none" />
  </svg>
);

export const TikTokIcon = ({ size, ...p }: P) => (
  <svg {...svg(size)} {...p}>
    <path d="M16.6 2h-3.3v13.2a2.9 2.9 0 1 1-2.1-2.8V9a6.3 6.3 0 1 0 5.4 6.2V8.6a7.7 7.7 0 0 0 4.4 1.4V6.7A4.4 4.4 0 0 1 16.6 2z" />
  </svg>
);

export const YouTubeIcon = ({ size, ...p }: P) => (
  <svg {...svg(size)} {...p}>
    <path d="M22 8.2a3 3 0 0 0-2.1-2.1C18 5.6 12 5.6 12 5.6s-6 0-7.9.5A3 3 0 0 0 2 8.2 31 31 0 0 0 1.6 12 31 31 0 0 0 2 15.8a3 3 0 0 0 2.1 2.1c1.9.5 7.9.5 7.9.5s6 0 7.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .4-3.8 31 31 0 0 0-.4-3.8zM10 15V9l5.2 3z" />
  </svg>
);

export const WhatsAppIcon = ({ size, ...p }: P) => (
  <svg {...svg(size)} {...p}>
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z" />
  </svg>
);

/** Only the networks the restaurant has filled in under Settings → Contact. */
export function socialLinks(c: { instagram: string; facebook: string; tiktok: string; whatsapp: string }) {
  return [
    { label: 'Instagram', href: c.instagram, Icon: InstagramIcon },
    { label: 'Facebook', href: c.facebook, Icon: FacebookIcon },
    { label: 'TikTok', href: c.tiktok, Icon: TikTokIcon },
    { label: 'WhatsApp', href: c.whatsapp ? `https://wa.me/${c.whatsapp}` : '', Icon: WhatsAppIcon },
  ].filter((s) => s.href);
}
