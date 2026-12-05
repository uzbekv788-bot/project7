/** Where the hero video and section stills live: /video in Next.js, a relative folder in the chat artifact */
const BASE = process.env.NEXT_PUBLIC_MEDIA_BASE ?? "/video";
export const media = (file: string) => `${BASE}/${file}`;
