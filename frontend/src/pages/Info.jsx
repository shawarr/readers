import { Link, useParams, Navigate } from 'react-router-dom'

const PAGES = {
  about: {
    title: 'About Us',
    intro:
      'Readers is an independent bookshop in Amman, stocking English and Arabic titles for every age, alongside toys, stationery, and gifts for the book-lovers in your life.',
    sections: [
      {
        heading: 'Our shop',
        body: [
          'We opened our doors on Issa An-Nouri Street with a simple idea: a bookshop should be a place you linger in, not just buy from. Our shelves are curated by people who read what they sell, and our staff picks change as often as our opinions do.',
          'Today we carry thousands of titles across fiction, children’s books, Arabic literature, reference and more, with new arrivals landing every week.',
        ],
      },
      {
        heading: 'Beyond books',
        body: [
          'Alongside the shelves you’ll find board games and puzzles, notebooks and journals, reading accessories, and a gift-wrap counter: everything you need to turn a book into a present.',
        ],
      },
      {
        heading: 'Visit us',
        body: [
          'Building 5, Issa An-Nouri St., 7th Circle, Amman, Jordan. Call us on (+962) 6 582 8488 or email support@readers.jo. We’re always happy to track down a title for you.',
        ],
      },
    ],
  },
  privacy: {
    title: 'Security and Privacy',
    intro:
      'We collect the minimum information needed to process your orders, and we never sell it. This page explains what we store and why.',
    sections: [
      {
        heading: 'What we collect',
        body: [
          'When you place an order we store your name, email, telephone number and delivery address so we can fulfil and deliver it. If you create an account, we also keep a password, stored only as a one-way hash and never as readable text.',
          'Your cart and wishlist are tied to an anonymous session identifier kept in a cookie on your device. You do not need an account to shop.',
        ],
      },
      {
        heading: 'How we use it',
        body: [
          'Order information is used to process, deliver and support your purchase. Newsletter subscription is strictly opt-in, and every email includes a way to unsubscribe.',
          'We do not sell, rent, or share your personal information with third parties for marketing purposes.',
        ],
      },
      {
        heading: 'Your choices',
        body: [
          'You can review and update your details, addresses and newsletter preference at any time from your account page. To request deletion of your data, contact us at support@readers.jo.',
        ],
      },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    intro: 'The terms below govern purchases made through this store.',
    sections: [
      {
        heading: 'Orders and pricing',
        body: [
          'All prices are shown in Jordanian Dinar (JOD) and include applicable taxes. We make every effort to keep pricing and availability accurate, but stock levels can change between the time you add an item and the time you check out. If an item becomes unavailable after you order, we will contact you to arrange a replacement or cancel the order.',
        ],
      },
      {
        heading: 'Delivery',
        body: [
          'Delivery within Amman typically arrives in 1–2 business days and is free on orders over 50 JOD. Delivery elsewhere in Jordan takes 2–4 business days and is free over 75 JOD. In-store collection is available at our 7th Circle branch, usually ready within 24 hours.',
        ],
      },
    ],
  },
}

export default function Info() {
  const { slug } = useParams()
  const page = PAGES[slug]

  if (!page) return <Navigate to="/" replace />

  return (
    <div className="mx-auto max-w-3xl px-6 py-12 md:py-16">
      <nav className="mb-4 text-xs text-brand-dark/50">
        <Link to="/" className="hover:text-brand-red">Home</Link>
        {' / '}
        <span>{page.title}</span>
      </nav>

      <h1 className="font-heading text-3xl text-brand-dark">{page.title}</h1>
      <p className="mt-3 text-base leading-relaxed text-brand-dark/70">{page.intro}</p>

      <div className="mt-10 space-y-9">
        {page.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="font-heading text-xl text-brand-dark">{section.heading}</h2>
            {section.body.map((paragraph, i) => (
              <p key={i} className="mt-3 text-sm leading-relaxed text-brand-dark/70">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>

      <div className="mt-12 rounded-lg border border-brand-dark/10 bg-white p-5 text-sm text-brand-dark/65">
        Still have a question?{' '}
        <Link to="/contact" className="font-semibold text-brand-red hover:underline">
          Get in touch
        </Link>{' '}
        and we&rsquo;ll help.
      </div>
    </div>
  )
}
