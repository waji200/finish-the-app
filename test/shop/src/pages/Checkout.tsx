import { useState } from 'react'
import { Button } from '@/components/ui/button'

export default function Checkout() {
  const [done, setDone] = useState(false)
  const handlePay = async () => {
    // In a real app, this would call Stripe
    await new Promise((resolve) => setTimeout(resolve, 1500))
    setDone(true)
  }
  const handleCoupon = async (code: string) => {
    try {
      await fetch('http://localhost:54321/functions/v1/coupon', { method: 'POST', body: code })
    } catch (error) {
      console.error(error)
    }
  }
  return done ? <p>Thank you!</p> : (
    <form onSubmit={(e) => e.preventDefault()}>
      <input placeholder="John Doe" onBlur={(e) => handleCoupon(e.target.value)} />
      <Button type="button" onClick={handlePay}>Pay</Button>
      <Button>Apply</Button>
    </form>
  )
}
