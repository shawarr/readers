import { Suspense, lazy } from 'react'
import { Routes, Route } from 'react-router-dom'
import Header from './components/Header'
import Footer from './components/Footer'
import CompareTray from './components/CompareTray'
import NewsletterPopup from './components/NewsletterPopup'
import Home from './pages/Home'
import Category from './pages/Category'
import ProductDetail from './pages/ProductDetail'
import Search from './pages/Search'
import Specials from './pages/Specials'
import Compare from './pages/Compare'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import Wishlist from './pages/Wishlist'
import Account from './pages/Account'
import OrderDetail from './pages/OrderDetail'
import Contact from './pages/Contact'
import SpecialOrder from './pages/SpecialOrder'
import Info from './pages/Info'
import SiteMap from './pages/SiteMap'
import NotFound from './pages/NotFound'

// Split out of the main bundle: shoppers never load the admin, and staff pay the
// cost once.
const AdminApp = lazy(() => import('./admin/AdminApp'))

function Storefront() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/category/:id" element={<Category />} />
          <Route path="/product/:id" element={<ProductDetail />} />
          <Route path="/search" element={<Search />} />
          <Route path="/specials" element={<Specials />} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/account" element={<Account />} />
          <Route path="/order/:id" element={<OrderDetail />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/special-order" element={<SpecialOrder />} />
          <Route path="/info/:slug" element={<Info />} />
          <Route path="/sitemap" element={<SiteMap />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <CompareTray />
      <NewsletterPopup />
      <Footer />
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      {/* The admin has its own chrome; no storefront header, footer or popups. */}
      <Route
        path="/admin/*"
        element={
          <Suspense
            fallback={
              <div className="flex min-h-screen items-center justify-center bg-slate-900 text-slate-400">
                Loading…
              </div>
            }
          >
            <AdminApp />
          </Suspense>
        }
      />
      <Route path="/*" element={<Storefront />} />
    </Routes>
  )
}
