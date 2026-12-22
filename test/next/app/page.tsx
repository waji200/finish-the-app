import Link from 'next/link'
const href = (slug) => `/blog/${slug}`
export default function Page() {
  return <><Link href="/cart">Cart</Link><Link href="/blog/hello?x=1#top">Post</Link><Link href="/old/thing">Old</Link><Link href={`/team/${1}`}>Team</Link><Link href="/pricing">Pricing</Link></>
}
