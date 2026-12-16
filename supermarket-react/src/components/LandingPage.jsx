import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  Baby,
  BadgePercent,
  Coffee,
  Globe,
  Camera,
  Leaf,
  Mail,
  Milk,
  Moon,
  ShieldCheck,
  ShoppingBasket,
  Sparkles,
  Sprout,
  Star,
  Sun,
  Tag,
  Truck,
  Wallet,
  X,
} from "lucide-react";

const pageVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.18 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.38 } },
};

function Reveal({ children, className = "", delay = 0, id }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      id={id}
      className={className}
      variants={itemVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.12 }}
      transition={{ delay, duration: reduceMotion ? 0 : 0.38 }}
    >
      {children}
    </motion.div>
  );
}

const landingCategories = [
  { label: "Fruits & Vegetables", icon: Sprout, tone: "mint", count: "Farm fresh daily" },
  { label: "Dairy & Bakery", icon: Milk, tone: "cream", count: "Milk, bread & eggs" },
  { label: "Rice, Atta & Dal", icon: ShoppingBasket, tone: "peach", count: "Pantry staples" },
  { label: "Snacks & Beverages", icon: Coffee, tone: "lilac", count: "Tea, juice & crisps" },
  { label: "Personal Care", icon: Sparkles, tone: "blue", count: "Everyday essentials" },
  { label: "Baby Care", icon: Baby, tone: "pink", count: "Gentle care picks" },
];

const features = [
  {
    icon: Sprout,
    title: "Fresh Groceries",
    text: "Hand-picked produce, dairy, and pantry staples checked for quality every morning.",
  },
  {
    icon: Wallet,
    title: "Affordable Prices",
    text: "Clear MRP comparisons, everyday markdowns, and instant coupon savings with SAVE10.",
  },
  {
    icon: Truck,
    title: "Fast Delivery",
    text: "Choose flexible same-day or next-day delivery slots with free delivery over ₹499.",
  },
  {
    icon: ShieldCheck,
    title: "Secure Payments",
    text: "Transparent billing with Cash on Delivery demo checkout and clear order tracking.",
  },
];

const testimonials = [
  {
    name: "Priya Kulkarni",
    location: "Pune",
    rating: 5,
    quote: "Ordering weekly rice, milk, and fresh tomatoes takes less than two minutes. The slot delivery timing is super convenient.",
  },
  {
    name: "Rohan Deshmukh",
    location: "Kothrud",
    rating: 5,
    quote: "I love seeing exact live stock counts and clear MRP savings before adding items to my basket.",
  },
  {
    name: "Ananya Nair",
    location: "Baner",
    rating: 5,
    quote: "Clean, fast, and easy to reorder staples. The SAVE10 offer and free delivery over ₹499 make everyday shopping lighter.",
  },
];

export default function LandingPage({ products, theme, onToggleTheme, onNavigate }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [infoModal, setInfoModal] = useState(null);

  const bestSellers = [...products]
    .filter(product => Number(product.quantity) > 0)
    .sort((a, b) => Number(b.soldCount ?? 0) - Number(a.soldCount ?? 0))
    .slice(0, 4);

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key="landing"
        className="landing-page grocery-landing-page"
        variants={pageVariants}
        initial="hidden"
        animate="visible"
        exit="exit"
      >
        <header className="landing-nav">
          <a className="landing-brand" href="#home">
            <span className="brand-mark"><Leaf size={18} /></span> SuperMart
          </a>
          <nav
            className={menuOpen ? "landing-menu-open" : ""}
            aria-label="Main navigation"
            onClick={() => setMenuOpen(false)}
          >
            <a href="#home">Home</a>
            <a href="#features">Features</a>
            <a href="#categories">Categories</a>
            <a href="#popular">Best Sellers</a>
            <a href="#reviews">Reviews</a>
            <a href="#about">About Us</a>
          </nav>
          <button
            className="landing-menu-toggle"
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(value => !value)}
          >
            {menuOpen ? "Close" : "Menu"}
          </button>
          <div className="landing-nav-actions">
            <motion.button
              className="theme-toggle"
              type="button"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              onClick={onToggleTheme}
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.93 }}
            >
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </motion.button>
            <motion.button
              className="landing-login"
              onClick={() => onNavigate("/login?role=customer")}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
            >
              Sign in <ArrowRight size={15} />
            </motion.button>
          </div>
        </header>

        <main id="home">
          <section className="landing-hero grocery-landing-hero">
            <div className="hero-copy">
              <span className="eyebrow"><span className="eyebrow-dot" /> YOUR NEIGHBOURHOOD GROCERY STORE</span>
              <h1>Everything You Need,<br /><span>Delivered Fresh.</span></h1>
              <p className="hero-description">
                Shop everyday groceries, fresh produce, and household staples at fair neighbourhood prices. Browse live store stock, save with instant discounts, and check out in seconds.
              </p>
              <div className="hero-actions">
                <motion.button
                  className="primary-cta"
                  onClick={() => onNavigate("/login?role=customer")}
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.97 }}
                >
                  Start Shopping <ArrowRight size={17} />
                </motion.button>
                <a className="secondary-cta" href="#categories">
                  Explore Categories <ArrowRight size={15} />
                </a>
              </div>
              <div className="hero-note">
                <span className="note-check">&#10003;</span> Live inventory sync · Free delivery over ₹499 · Extra 10% off with SAVE10
              </div>
            </div>

            <div className="hero-art grocery-hero-art" aria-label="Fresh groceries arranged in a basket">
              <div className="art-orbit orbit-one" />
              <div className="art-orbit orbit-two" />
              <div className="art-sticker sticker-top">UP TO<br />25% OFF</div>
              <div className="art-plant plant-left">&#10033;</div>
              <div className="art-plant plant-right">&#10047;</div>
              <div className="produce-card">
                <span>GOOD THINGS</span>
                <strong>For your<br />every day.</strong>
                <div className="produce-bars"><i /><i /><i /><i /><i /><i /><i /></div>
              </div>
              <div className="grocery-basket">
                <div className="basket-produce">
                  <span className="produce apple">&#9679;</span>
                  <span className="produce orange">&#9679;</span>
                  <span className="produce pear">&#9679;</span>
                  <span className="produce leafy">&#10047;</span>
                  <span className="produce carrot">&#9673;</span>
                  <span className="produce bread">&#9632;</span>
                </div>
                <div className="basket-lines"><i /><i /><i /><i /><i /><i /></div>
                <div className="basket-base" />
              </div>
              <div className="art-caption"><span className="caption-line" /> Fresh picks in every basket</div>
              <motion.div
                className="hero-floating-card hero-stock-card"
                animate={{ y: [0, -7, 0] }}
                transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
              >
                <span className="floating-card-icon"><Truck size={16} /></span>
                <div><small>FAST DELIVERY</small><strong>Same-day slots</strong></div>
                <span className="floating-status">Ready</span>
              </motion.div>
              <motion.div
                className="hero-floating-card hero-supplier-card"
                animate={{ y: [0, 6, 0] }}
                transition={{ duration: 5.1, repeat: Infinity, ease: "easeInOut" }}
              >
                <span className="floating-card-icon gold"><Tag size={16} /></span>
                <div><small>BEST VALUE</small><strong>Use code SAVE10</strong></div>
              </motion.div>
            </div>
          </section>

          <Reveal className="landing-features-section" id="features">
            <div className="landing-section-heading">
              <div>
                <span className="section-eyebrow">WHY SHOP WITH SUPERMART</span>
                <h2>Built for fast, affordable daily shopping</h2>
              </div>
            </div>
            <div className="landing-features-grid">
              {features.map(({ icon: FeatureIcon, title, text }) => (
                <motion.article
                  key={title}
                  className="landing-feature-card"
                  whileHover={{ y: -4 }}
                  transition={{ duration: 0.2 }}
                >
                  <span className="landing-feature-icon"><FeatureIcon size={20} /></span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </motion.article>
              ))}
            </div>
          </Reveal>

          <Reveal className="landing-category-section" id="categories">
            <div className="landing-section-heading">
              <div>
                <span className="section-eyebrow">FIND YOUR EVERYDAY FAVOURITES</span>
                <h2>Popular shopping categories</h2>
              </div>
              <button className="landing-text-link" onClick={() => onNavigate("/shop")}>
                View all groceries <ArrowRight size={15} />
              </button>
            </div>
            <div className="landing-category-grid">
              {landingCategories.map(({ label, icon: CategoryIcon, tone, count }) => (
                <motion.button
                  key={label}
                  className={"landing-category-card " + tone}
                  onClick={() => onNavigate("/shop?category=" + encodeURIComponent(label))}
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <span><CategoryIcon size={23} /></span>
                  <strong>{label}</strong>
                  <small>{count} <ArrowRight size={13} /></small>
                </motion.button>
              ))}
            </div>
          </Reveal>

          <Reveal className="landing-offer-card">
            <span className="landing-offer-icon"><BadgePercent size={21} /></span>
            <div>
              <span className="section-eyebrow">HIGHLIGHTED OFFER &amp; DISCOUNT</span>
              <h2>Save 10% with SAVE10 + Free Delivery over ₹499</h2>
              <p>Apply demo coupon SAVE10 in your basket or at checkout. Local demo preview — no real payment is collected.</p>
            </div>
            <motion.button
              className="primary-cta"
              onClick={() => onNavigate("/shop")}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
            >
              Shop Today&apos;s Deals <ArrowRight size={16} />
            </motion.button>
          </Reveal>

          <Reveal className="landing-popular-section" id="popular">
            <div className="landing-section-heading">
              <div>
                <span className="section-eyebrow">CUSTOMER FAVOURITES</span>
                <h2>Best-selling products preview</h2>
                <p>Live prices, MRP discounts, and stock counts straight from your store inventory.</p>
              </div>
              <button className="landing-text-link" onClick={() => onNavigate("/shop")}>
                Shop all products <ArrowRight size={15} />
              </button>
            </div>
            {bestSellers.length ? (
              <div className="landing-product-grid">
                {bestSellers.map((product, index) => {
                  const ProductIcon = [Sprout, Milk, ShoppingBasket, Coffee][index % 4];
                  const mrp = Number(product.originalPrice) || 0;
                  const price = Number(product.price) || 0;
                  const discount = mrp > price ? Math.round((1 - price / mrp) * 100) : 0;
                  return (
                    <motion.article
                      className="landing-product-card"
                      key={product.id}
                      variants={itemVariants}
                      initial="hidden"
                      whileInView="visible"
                      viewport={{ once: true }}
                      transition={{ delay: index * 0.06 }}
                      whileHover={{ y: -4 }}
                    >
                      <div className="landing-product-top">
                        <span className={"landing-product-icon product-tone-" + (index % 4)}>
                          <ProductIcon size={22} />
                        </span>
                        {discount > 0 && <span className="landing-discount-pill">{discount}% OFF</span>}
                      </div>
                      <span className="landing-stock"><i /> {product.quantity} in stock</span>
                      <small>{product.brand || product.category}</small>
                      <strong>{product.name}</strong>
                      {Number(product.rating) > 0 && (
                        <span className="landing-product-rating">
                          <Star size={12} fill="currentColor" /> {Number(product.rating).toFixed(1)}
                          {product.reviewCount ? <small>({product.reviewCount})</small> : null}
                        </span>
                      )}
                      <div className="landing-product-bottom">
                        <span className="landing-product-price">
                          ₹{price.toLocaleString("en-IN")}
                          {mrp > price && <del>₹{mrp.toLocaleString("en-IN")}</del>}
                        </span>
                        <button type="button" className="landing-shop-mini" onClick={() => onNavigate("/shop")}>
                          Shop <ArrowRight size={12} />
                        </button>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            ) : (
              <div className="landing-catalogue-note">
                <ShoppingBasket size={19} />
                <span>Open the store to browse today&apos;s catalogue and availability.</span>
                <button onClick={() => onNavigate("/shop")}>Open store <ArrowRight size={14} /></button>
              </div>
            )}
          </Reveal>

          <Reveal className="landing-testimonials-section" id="reviews">
            <div className="landing-section-heading">
              <div>
                <span className="section-eyebrow">SHOPPER STORIES (SAMPLE REVIEWS)</span>
                <h2>Loved by neighbourhood households</h2>
              </div>
            </div>
            <div className="landing-testimonials-grid">
              {testimonials.map(review => (
                <motion.article key={review.name} className="landing-testimonial-card" whileHover={{ y: -3 }}>
                  <div className="testimonial-stars" aria-label={`${review.rating} out of 5 stars`}>
                    {Array.from({ length: review.rating }).map((_, idx) => (
                      <Star key={idx} size={14} fill="currentColor" />
                    ))}
                  </div>
                  <p>&ldquo;{review.quote}&rdquo;</p>
                  <div className="testimonial-author">
                    <strong>{review.name}</strong>
                    <span>{review.location}</span>
                  </div>
                </motion.article>
              ))}
            </div>
          </Reveal>

          <Reveal className="landing-about-panel" id="about">
            <div>
              <span className="section-eyebrow">ABOUT SUPERMART</span>
              <h2>Your local store,<br />a little easier to shop.</h2>
            </div>
            <p>
              SuperMart connects a real-time store inventory system with an everyday grocery storefront. Customers can check live product availability, build a basket with savings, and track orders — while store admins manage stock, suppliers, orders, and analytics from one dashboard.
            </p>
            <div className="landing-demo-note">
              <ShieldCheck size={17} />
              <span>Demo environment: Customer checkout and login run locally in your browser unless connected to a backend API via environment variables.</span>
            </div>
          </Reveal>

          <footer id="contact" className="landing-footer">
            <a className="landing-brand" href="#home"><span className="brand-mark"><Leaf size={17} /></span> SuperMart</a>
            <span>Everyday groceries, thoughtfully brought together.</span>
            <div className="landing-footer-links">
              <a href="#about">About Us</a>
              <button type="button" onClick={() => setInfoModal("contact")}>Contact</button>
              <button type="button" onClick={() => setInfoModal("privacy")}>Privacy Policy</button>
              <button type="button" onClick={() => onNavigate("/login")}>Store Admin</button>
            </div>
            <div className="landing-social-links" aria-label="Social links">
              <a href="https://instagram.com" target="_blank" rel="noreferrer" aria-label="Instagram"><Camera size={16} /></a>
              <a href="mailto:support@supermart.example" aria-label="Email support"><Mail size={16} /></a>
              <a href="#home" aria-label="Website"><Globe size={16} /></a>
            </div>
            <small id="privacy">
              Preview privacy: basket, wishlist, and demo orders stay in this browser. Do not enter sensitive details. No payment is processed. &copy; {new Date().getFullYear()} SuperMart
            </small>
          </footer>
        </main>

        <AnimatePresence>
          {infoModal && (
            <motion.div
              className="modal-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setInfoModal(null)}
            >
              <motion.div
                className="product-modal landing-info-modal"
                role="dialog"
                aria-modal="true"
                initial={{ opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
                onClick={event => event.stopPropagation()}
              >
                <div className="modal-header">
                  <div>
                    <h2>{infoModal === "contact" ? "Contact SuperMart" : "Privacy Policy"}</h2>
                    <p>{infoModal === "contact" ? "Store support & team inquiries" : "How preview data is handled"}</p>
                  </div>
                  <button type="button" className="close-button" aria-label="Close modal" onClick={() => setInfoModal(null)}>
                    <X size={17} />
                  </button>
                </div>
                {infoModal === "contact" ? (
                  <div className="landing-info-body">
                    <p><strong>Store Support:</strong> support@supermart.example</p>
                    <p><strong>Delivery Hours:</strong> 9:00 AM – 9:00 PM daily</p>
                    <p><strong>Location:</strong> Pune, Maharashtra</p>
                    <div className="modal-actions">
                      <button type="button" className="save-button" onClick={() => { setInfoModal(null); onNavigate("/shop"); }}>
                        Go to Store
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="landing-info-body">
                    <p>In demo seed mode, all cart items, wishlists, demo orders, and inventory changes are stored locally in your browser&apos;s <code>localStorage</code>.</p>
                    <p>No passwords are stored in plain text and no real payments or personal data are transmitted externally.</p>
                    <div className="modal-actions">
                      <button type="button" className="save-button" onClick={() => setInfoModal(null)}>
                        Got it
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>
  );
}
