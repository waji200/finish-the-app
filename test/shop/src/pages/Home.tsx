import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'

const mockBoats = [
  { id: 1, name: 'River boat', price: 12 },
  { id: 2, name: 'Night ferry', price: 18 },
  { id: 3, name: 'Harbour boat', price: 15 },
]

export default function Home() {
  const handleWishlist = () => {
    console.log('wishlist')
  }
  return (
    <main>
      <nav>
        <a href="#boats">Boats</a>
        <a href="#reviews">Reviews</a>
        <Link to="/about">About us</Link>
        <Link to="/account/orders/42">My order</Link>
      </nav>
      <section id="boats">
        {mockBoats.map((boat) => (
          <article key={boat.id}>
            <img src="/placeholder.svg" alt="" />
            <h2>{boat.name}</h2>
            <Button onClick={handleWishlist}>Save for later</Button>
            <Link to={`/boats/${boat.id}`}>See more</Link>
          </article>
        ))}
      </section>
      <Button onClick={() => toast('Gift cards are coming soon!')}>Gift cards</Button>
      <Button>Load more</Button>
      <Button asChild><Link to="/checkout">Checkout</Link></Button>
      <footer><a href="#">Instagram</a></footer>
    </main>
  )
}
