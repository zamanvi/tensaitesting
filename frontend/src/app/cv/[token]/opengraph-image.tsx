import { ImageResponse } from 'next/og';
import { loadShareCv } from '@/lib/cvShare';

// The picture WhatsApp and other apps show for a CV link: 1200 x 630, so it is a large card on
// every phone. Photo on the left, short name, role and bullet points on the right. Without a
// photo (or when every chosen country hides it) the card is the same, with the Tensai mark.
export const alt = 'Tensai candidate CV';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// The image renderer reads PNG and JPEG only, and has no Bangla or Japanese font: so a photo in
// another format is left out, and only plain Latin text is drawn.
async function photoData(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    const type = (res.headers.get('content-type') ?? '').split(';')[0];
    if (!res.ok || !['image/jpeg', 'image/png'].includes(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 2_500_000) return null;
    return `data:${type};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}
const latin = (s: string) => /^[\x20-\x7E -ɏ•–—]+$/.test(s);

export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const cv = await loadShareCv(token);
  const photo = cv ? await photoData(cv.photo) : null;
  const bullets = (cv?.bullets ?? []).filter(latin).slice(0, 4);
  const name = cv && latin(cv.name) ? cv.name : 'Tensai candidate';
  const headline = cv?.headline && latin(cv.headline) ? cv.headline : '';

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#10294a', color: '#ffffff', padding: 56 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 320, flexShrink: 0 }}>
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} width={300} height={300} alt="" style={{ width: 300, height: 300, borderRadius: 150, objectFit: 'cover', border: '8px solid #ffffff' }} />
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 300, height: 300, borderRadius: 150, background: '#0f4c81', border: '8px solid #ffffff', fontSize: 150, fontWeight: 800 }}>T</div>
          )}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', flex: 1, paddingLeft: 40 }}>
          <div style={{ display: 'flex', fontSize: 24, letterSpacing: 3, color: '#8fc4ee', fontWeight: 700 }}>TENSAI MOBILITY</div>
          <div style={{ display: 'flex', fontSize: 72, fontWeight: 800, marginTop: 14, lineHeight: 1.1 }}>{name}</div>
          {headline ? <div style={{ display: 'flex', fontSize: 38, fontWeight: 700, color: '#cfe3f7', marginTop: 8 }}>{headline}</div> : null}
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 28 }}>
            {bullets.map((b, i) => (
              <div key={i} style={{ display: 'flex', fontSize: 30, color: '#ffffff', marginTop: i === 0 ? 0 : 10 }}>
                <span style={{ color: '#4ade80', marginRight: 14 }}>✓</span>{b}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
