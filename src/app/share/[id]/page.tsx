import Link from 'next/link';
export default function SharePage({ params }: { params: { id: string } }) { return <main className="share-page"><Link href="/">✦ SaiverseGPT</Link><h1>Shared conversation</h1><p>This conversation may be private or unavailable.</p><p>Public sharing requires a signed-in account.</p></main>; }
