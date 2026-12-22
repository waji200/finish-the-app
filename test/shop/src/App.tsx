import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Account from './pages/Account'
import Checkout from './pages/Checkout'
import Home from './pages/Home'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/account" element={<Account />}>
          <Route path="orders/:id" element={<Account />} />
        </Route>
        <Route path="/checkout" element={<Checkout />} />
      </Routes>
    </BrowserRouter>
  )
}
