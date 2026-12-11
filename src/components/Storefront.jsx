import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, BadgePercent, Check, ChevronDown, Clock3, Heart, Leaf, MapPin, Menu, Minus, Moon, Plus, Search, ShoppingBag, ShoppingCart, SlidersHorizontal, Star, Sun, Truck, UserRound, X } from "lucide-react";
import { productService } from "../services/productService";
import "./Storefront.css";

const categoryList = [
  { label: "All groceries", icon: "🛒", match: [] },
  { label: "Fruits & Vegetables", icon: "🥬", match: ["Fruits"] },
  { label: "Dairy & Bakery", icon: "🥛", match: ["Dairy", "Bakery"] },
  { label: "Rice, Atta & Dal", icon: "🌾", match: ["Grocery"] },
  { label: "Snacks & Beverages", icon: "🥨", match: ["Snacks"] },
  { label: "Personal Care", icon: "🧴", match: ["Personal Care"] },
  { label: "Household Essentials", icon: "🧺", match: [] },
  { label: "Frozen Foods", icon: "❄️", match: [] },
  { label: "Baby Care", icon: "🧸", match: [] },
  { label: "Cleaning Products", icon: "🧹", match: [] },
  { label: "Cooking Essentials", icon: "🫒", match: ["Grocery"] },
];

const categoryImages = {
  Grocery: "photo-1586201375761-83865001e31c",
  Dairy: "photo-1563636619-e9143da7973b",
  Bakery: "photo-1509440159596-0249088772ff",
  Fruits: "photo-1560806887-1e4cd0b6cbd6",
  "Personal Care": "photo-1600857544200-b2f666a9a2ec",
  Snacks: "photo-1558961363-fa8fdf82db35",
};
const categoryColors = { Grocery: "sand", Dairy: "blue", Bakery: "orange", Fruits: "green", "Personal Care": "purple", Snacks: "pink" };
const money = value => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value || 0);
const productPrice = product => Number(product.sellingPrice ?? product.price) || 0;
const productOriginalPrice = product => Number(product.originalPrice ?? product.mrp) || 0;
const productDiscount = product => Number(product.discountPercent) || (productOriginalPrice(product) > productPrice(product) ? Math.round((1 - productPrice(product) / productOriginalPrice(product)) * 100) : 0);
const safeRead = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };

function productImage(product) {
  const image = product.image || product.imageUrl || `https://images.unsplash.com/${categoryImages[product.category] || "photo-1542838132-92c53300491e"}?auto=format&fit=crop&w=640&q=80`;
  return image;
}

function StoreProductCard({ product, quantity, wished, onAdd, onStep, onWish, onQuickView, index }) {
  const available = Math.max(0, Number(product.quantity) || 0);
  const status = available === 0 ? "Sold out" : available <= 10 ? "Low stock" : "In stock";
  const currentPrice = productPrice(product);
  const originalPrice = productOriginalPrice(product);
  const discount = productDiscount(product);
  const rating = Number(product.rating) || 0;
  return <motion.article className="store-product-card" layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index * .035, .22) }} whileHover={{ y: -4 }}>
    <div className={`store-product-photo ${categoryColors[product.category] || "green"}`} onClick={() => onQuickView(product)} role="button" tabIndex={0} onKeyDown={event => event.key === "Enter" && onQuickView(product)}>
      <img src={productImage(product)} alt={product.name} loading="lazy" onError={event => { event.currentTarget.style.display = "none"; }} />
      <span className={`stock-pill ${available === 0 ? "unavailable" : available <= 10 ? "limited" : ""}`}>{status}</span>
      {discount > 0 && <span className="product-discount-pill">{discount}% OFF</span>}
      <motion.button className={`wish-button ${wished ? "is-wished" : ""}`} type="button" aria-label={wished ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`} onClick={event => { event.stopPropagation(); onWish(product.id); }} whileTap={{ scale: .82 }}><Heart size={17} fill={wished ? "currentColor" : "none"}/></motion.button>
      <button className="quick-view-button" type="button" onClick={event => { event.stopPropagation(); onQuickView(product); }}>Quick view</button>
    </div>
    <div className="store-product-info">
      <span className="product-brand">{product.brand || product.category || "SuperMart select"}</span>
      <h3 title={product.name}>{product.name}</h3>
      {rating > 0 && <div className="product-rating"><Star size={12} fill="currentColor"/><b>{rating.toFixed(1)}</b>{Number(product.reviewCount) > 0 && <small>({Number(product.reviewCount).toLocaleString("en-IN")})</small>}</div>}
      <div className="product-card-bottom"><div className="product-price-stack"><span><strong>{money(currentPrice)}</strong>{originalPrice > currentPrice && <del>{money(originalPrice)}</del>}</span><small>{available > 0 ? `${available} available` : "Currently unavailable"}</small></div>
        {quantity > 0 ? <div className="stepper compact-stepper"><button onClick={() => onStep(product, -1)} aria-label={`Remove one ${product.name}`}><Minus size={13}/></button><b>{quantity}</b><button onClick={() => onStep(product, 1)} disabled={quantity >= available} aria-label={`Add one ${product.name}`}><Plus size={13}/></button></div> : <motion.button className="add-product-button" onClick={() => onAdd(product)} disabled={!available} whileHover={{ scale: 1.04 }} whileTap={{ scale: .95 }}><Plus size={15}/> Add</motion.button>}
      </div>
    </div>
  </motion.article>;
}

function Tracking({ order, onShop }) {
  const steps = ["Order placed", "Confirmed", "Packed", "Out for delivery", "Delivered"];
  const active = order.status === "Delivered" ? 4 : 1;
  return <section className="customer-panel order-panel"><button className="back-link" onClick={onShop}><ArrowLeft size={16}/> Continue shopping</button><div className="order-success"><span><Check size={26}/></span><div><p>DEMO ORDER CREATED</p><h1>Your basket is in good hands.</h1><small>This is a local demo. The order was not sent to a store or payment provider.{order.paymentMethod === "cod-demo" ? " Demo option selected: cash on delivery; nothing will be collected." : ""}</small></div></div><div className="order-meta"><div><small>ORDER ID</small><strong>{order.id}</strong></div><div><small>PLACED</small><strong>{new Date(order.date).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</strong></div><div><small>DELIVERY WINDOW</small><strong>{order.slot}</strong></div><div><small>DEMO TOTAL</small><strong>{money(order.total)}</strong></div></div><h2>Order progress</h2><div className="tracking-steps">{steps.map((step, index) => <div className={`tracking-step ${index <= active ? "complete" : ""}`} key={step}><span>{index < active ? <Check size={14}/> : index + 1}</span><small>{step}</small></div>)}</div><div className="ordered-items"><h2>Items in this order</h2>{order.items.map(item => <div key={item.id}><span>{item.name} <small>× {item.quantity}</small></span><strong>{money(item.price * item.quantity)}</strong></div>)}</div></section>;
}

export default function Storefront({ theme, onToggleTheme, onAdminLogin, customerProfile, onCustomerSignOut }) {
  const reduceMotion = useReducedMotion();
  const requestedCategory = new URLSearchParams(window.location.search).get("category");
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeCategory, setActiveCategory] = useState(() => categoryList.some(item => item.label === requestedCategory) ? requestedCategory : "All groceries");
  const [sort, setSort] = useState("featured");
  const [priceFilter, setPriceFilter] = useState("any");
  const [cart, setCart] = useState(() => safeRead("supermart.customer.cart.v1", []));
  const [wishlist, setWishlist] = useState(() => safeRead("supermart.customer.wishlist.v1", []));
  const [recentlyViewed, setRecentlyViewed] = useState(() => safeRead("supermart.customer.recent.v1", []));
  const [orders, setOrders] = useState(() => safeRead("supermart.customer.orders.v1", []));
  const [page, setPage] = useState("shop");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [quickProduct, setQuickProduct] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [addressOpen, setAddressOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [address, setAddress] = useState("Home · Pune, Maharashtra");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroSlide, setHeroSlide] = useState(0);
  const [clock, setClock] = useState(() => Date.now());
  const [coupon, setCoupon] = useState("");
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponMessage, setCouponMessage] = useState("");
  const [checkoutError, setCheckoutError] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cod-demo");
  const [toast, setToast] = useState("");
  const [checkoutForm, setCheckoutForm] = useState({ name: "", phone: "", address: "", date: "", slot: "9 AM – 12 PM" });

  const loadProducts = useCallback(async () => {
    try { setLoadError(""); setProducts(await productService.list()); }
    catch (error) { setLoadError(error.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { const timer = window.setTimeout(loadProducts, 0); window.addEventListener("focus", loadProducts); return () => { window.clearTimeout(timer); window.removeEventListener("focus", loadProducts); }; }, [loadProducts]);
  useEffect(() => { localStorage.setItem("supermart.customer.cart.v1", JSON.stringify(cart)); }, [cart]);
  useEffect(() => { localStorage.setItem("supermart.customer.wishlist.v1", JSON.stringify(wishlist)); }, [wishlist]);
  useEffect(() => { localStorage.setItem("supermart.customer.recent.v1", JSON.stringify(recentlyViewed)); }, [recentlyViewed]);
  useEffect(() => { localStorage.setItem("supermart.customer.orders.v1", JSON.stringify(orders)); }, [orders]);
  useEffect(() => { if (!toast) return undefined; const timer = setTimeout(() => setToast(""), 2400); return () => clearTimeout(timer); }, [toast]);
  useEffect(() => { const timer = setInterval(() => setHeroSlide(index => (index + 1) % 3), 6500); return () => clearInterval(timer); }, []);
  useEffect(() => { if (!quickProduct) return undefined; const handler = event => event.key === "Escape" && setQuickProduct(null); window.addEventListener("keydown", handler); return () => window.removeEventListener("keydown", handler); }, [quickProduct]);

  const cartItems = useMemo(() => cart.map(item => ({ ...item, product: products.find(product => String(product.id) === String(item.id)) })).filter(item => item.product), [cart, products]);
  const itemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartItems.reduce((sum, item) => sum + productPrice(item.product) * item.quantity, 0);
  const discount = couponApplied ? Math.round(subtotal * .1) : 0;
  const delivery = subtotal === 0 || subtotal >= 499 ? 0 : 30;
  const total = Math.max(0, subtotal - discount + delivery);

  const filteredProducts = useMemo(() => {
    const category = categoryList.find(item => item.label === activeCategory);
    const filtered = products.filter(product => {
      const matchesCategory = activeCategory === "All groceries" || category?.match.includes(product.category);
      const matchesQuery = `${product.name} ${product.category} ${product.brand || ""}`.toLowerCase().includes(query.toLowerCase());
      const available = Number(product.quantity) > 0;
      const matchesPage = page !== "wishlist" || wishlist.some(id => String(id) === String(product.id));
      const price = productPrice(product);
      const matchesPrice = priceFilter === "any" || (priceFilter === "500+" ? price >= 500 : price <= Number(priceFilter));
      return matchesCategory && matchesQuery && matchesPage && matchesPrice && (page === "wishlist" || available);
    });
    if (sort === "price-low") filtered.sort((a, b) => productPrice(a) - productPrice(b));
    if (sort === "price-high") filtered.sort((a, b) => productPrice(b) - productPrice(a));
    if (sort === "name") filtered.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "popular") filtered.sort((a, b) => Number(b.popularity ?? b.soldCount ?? 0) - Number(a.popularity ?? a.soldCount ?? 0));
    if (sort === "rating") filtered.sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
    return filtered;
  }, [products, activeCategory, query, sort, page, wishlist, priceFilter]);
  const hasPopularity = products.some(product => Number(product.popularity ?? product.soldCount) > 0);
  const hasRatings = products.some(product => Number(product.rating) > 0);
  const recentlyViewedProducts = recentlyViewed.map(id => products.find(product => String(product.id) === String(id))).filter(Boolean);
  const dealProducts = products.filter(product => productDiscount(product) > 0 && Number(product.quantity) > 0);
  const bestSellerProducts = products.filter(product => Number(product.soldCount ?? product.unitsSold ?? product.popularity) > 0)
    .sort((a, b) => Number(b.soldCount ?? b.unitsSold ?? b.popularity) - Number(a.soldCount ?? a.unitsSold ?? a.popularity)).slice(0, 8);
  const trendingProducts = products.filter(product => product.trending === true || product.isTrending === true || Number(product.trendingScore) > 0)
    .sort((a, b) => Number(b.trendingScore || 0) - Number(a.trendingScore || 0)).slice(0, 8);
  const recentlyAddedProducts = products.filter(product => {
    const addedAt = Date.parse(product.createdAt || product.addedAt || product.dateAdded || "");
    return Number.isFinite(addedAt);
  }).sort((a, b) => Date.parse(b.createdAt || b.addedAt || b.dateAdded) - Date.parse(a.createdAt || a.addedAt || a.dateAdded)).slice(0, 8);
  const lastViewedProduct = recentlyViewedProducts[0];
  const recommendedProducts = lastViewedProduct
    ? products.filter(product => String(product.id) !== String(lastViewedProduct.id) && product.category === lastViewedProduct.category && Number(product.quantity) > 0).slice(0, 8)
    : products.filter(product => product.recommended === true && Number(product.quantity) > 0).slice(0, 8);
  const searchSuggestions = (query.trim()
    ? products.filter(product => `${product.name} ${product.category} ${product.brand || ""}`.toLowerCase().includes(query.trim().toLowerCase()))
    : products.filter(product => Number(product.quantity) > 0)).slice(0, 5);
  const promotionExpiry = products.map(product => ({ product, expiry: Date.parse(product.promotionExpiresAt ?? product.offerExpiresAt ?? "") }))
    .filter(item => productDiscount(item.product) > 0 && Number.isFinite(item.expiry) && item.expiry > clock)
    .sort((a, b) => a.expiry - b.expiry)[0]?.expiry ?? null;
  useEffect(() => {
    if (!promotionExpiry) return undefined;
    const interval = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [promotionExpiry]);
  const promotionCountdown = promotionExpiry ? Math.max(0, Math.floor((promotionExpiry - clock) / 1000)) : null;

  const updateQuantity = (product, delta) => {
    setCart(current => {
      const existing = current.find(item => String(item.id) === String(product.id));
      const next = (existing?.quantity || 0) + delta;
      if (delta > 0 && next > Number(product.quantity)) { setToast(`Only ${product.quantity} ${product.name} available`); return current; }
      if (next <= 0) return current.filter(item => String(item.id) !== String(product.id));
      return existing ? current.map(item => String(item.id) === String(product.id) ? { ...item, quantity: next } : item) : [...current, { id: product.id, quantity: next }];
    });
  };
  const addToCart = product => { updateQuantity(product, 1); setToast(`${product.name} added to your basket`); };
  const toggleWish = id => setWishlist(current => current.some(value => String(value) === String(id)) ? current.filter(value => String(value) !== String(id)) : [...current, id]);
  const openQuickView = product => { setRecentlyViewed(current => [product.id, ...current.filter(id => String(id) !== String(product.id))].slice(0, 8)); setQuickProduct(product); };
  const selectCategory = label => { setActiveCategory(label); setPage("shop"); setMobileMenuOpen(false); document.getElementById("shop-products")?.scrollIntoView({ behavior: reduceMotion ? "instant" : "smooth", block: "start" }); };
  const applyCoupon = () => { if (coupon.trim().toUpperCase() === "SAVE10") { setCouponApplied(true); setCouponMessage("10% demo discount applied."); } else { setCouponApplied(false); setCouponMessage("Try the demo coupon SAVE10."); } };
  const startCheckout = () => { setCheckoutError(""); setCheckoutForm(current => ({ ...current, address: current.address || address.replace(/^Home · /, ""), date: current.date || new Date(Date.now() + 86400000).toISOString().slice(0, 10) })); setCartOpen(false); setPage("checkout"); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const placeDemoOrder = event => {
    event.preventDefault(); setCheckoutError("");
    const stale = cartItems.find(item => Number(item.product.quantity) < item.quantity);
    if (stale) { setCheckoutError(`${stale.product.name} no longer has enough stock. Please update your basket.`); loadProducts(); return; }
    const order = { id: `SM-${Date.now().toString().slice(-8)}`, date: new Date().toISOString(), slot: checkoutForm.slot, paymentMethod, status: "Confirmed", total, items: cartItems.map(item => ({ id: item.product.id, name: item.product.name, price: productPrice(item.product), quantity: item.quantity })) };
    setOrders(current => [order, ...current]); setSelectedOrder(order); setCart([]); setCouponApplied(false); setPage("tracking"); window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const buyNow = product => {
    const existingQuantity = cart.find(item => String(item.id) === String(product.id))?.quantity || 0;
    if (!Number(product.quantity) || existingQuantity >= Number(product.quantity)) { setToast("This product is not available in the requested quantity"); return; }
    setCart(current => current.some(item => String(item.id) === String(product.id))
      ? current.map(item => String(item.id) === String(product.id) ? { ...item, quantity: item.quantity + 1 } : item)
      : [...current, { id: product.id, quantity: 1 }]);
    setCheckoutError("");
    setCheckoutForm(current => ({ ...current, address: current.address || address.replace(/^Home · /, ""), date: current.date || new Date(Date.now() + 86400000).toISOString().slice(0, 10) }));
    setQuickProduct(null); setPage("checkout"); window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const slides = [
    { kicker: "FRESH PICKS · EVERY DAY", title: "Everything your home needs, all in one place!", text: "A little less running around. A lot more good things in your basket.", action: "Shop fresh picks", tone: "mint", icon: "🥑" },
    { kicker: "SMARTER EVERYDAY SHOPPING", title: "The good stuff, at a better value.", text: "Stock up on pantry favourites and make every meal feel easy.", action: "Explore the pantry", tone: "peach", icon: "🥫" },
    { kicker: "A LITTLE EXTRA FOR YOUR BASKET", title: "Save 10% on your demo order.", text: "Use SAVE10 at checkout. Delivery is on us over ₹499.", action: "See today’s offers", tone: "lilac", icon: "🎁" },
  ];
  const showShop = () => { setPage("shop"); setActiveCategory("All groceries"); setQuery(""); };
  const renderShelf = (eyebrow, title, items) => items.length > 0 && <section className="store-data-shelf"><div className="store-section-heading"><div><span className="store-eyebrow">{eyebrow}</span><h2>{title}</h2></div></div><motion.div layout className="store-product-grid">{items.map((product, index) => <StoreProductCard key={`${title}-${product.id}`} product={product} index={index} quantity={cart.find(item => String(item.id) === String(product.id))?.quantity || 0} wished={wishlist.some(id => String(id) === String(product.id))} onAdd={addToCart} onStep={updateQuantity} onWish={toggleWish} onQuickView={openQuickView}/>)}</motion.div></section>;

  return <div className="storefront">
    <div className="store-promo-strip"><span><Truck size={14}/> Free delivery on orders above ₹499</span><span className="promo-strip-right">Fresh finds. Fair prices. Delivered to your door.</span></div>
    <header className="store-header">
      <button className="store-mobile-menu" aria-label="Toggle category menu" aria-expanded={mobileMenuOpen} aria-controls="store-category-navigation" onClick={() => setMobileMenuOpen(open => !open)}><Menu size={20}/></button>
      <button className="store-logo" onClick={showShop}><span className="store-logo-mark"><Leaf size={20}/></span><span>Super<span>Mart</span><small>GOOD THINGS, EVERY DAY</small></span></button>
      <div className="address-wrap"><button className="delivery-address" onClick={() => setAddressOpen(open => !open)}><MapPin size={17}/><span><small>DELIVERING TO</small><strong>{address}</strong></span><ChevronDown size={15}/></button><AnimatePresence>{addressOpen && <motion.div className="address-popover" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}><strong>Choose a delivery area</strong>{["Home · Pune, Maharashtra", "Office · Pune, Maharashtra", "Add a new address"].map(value => <button key={value} onClick={() => { setAddress(value); setAddressOpen(false); }}>{value}</button>)}</motion.div>}</AnimatePresence></div>
      <label className="store-search"><Search size={18}/><input value={query} onFocus={() => setSearchFocused(true)} onBlur={() => setSearchFocused(false)} onKeyDown={event => event.key === "Escape" && setSearchFocused(false)} onChange={event => { setQuery(event.target.value); setPage("shop"); }} placeholder="Search for rice, apples, milk…" aria-label="Search groceries"/><kbd>⌘ K</kbd><AnimatePresence>{searchFocused && <motion.div className="search-suggestions" initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}><strong>{query.trim() ? "Matching products" : "Popular in your store"}</strong>{searchSuggestions.length ? searchSuggestions.map(product => <button type="button" key={product.id} onMouseDown={event => event.preventDefault()} onClick={() => { setQuery(product.name); setActiveCategory("All groceries"); setPage("shop"); setSearchFocused(false); }}><img src={productImage(product)} alt=""/><span>{product.name}<small>{product.category} · {money(productPrice(product))}</small></span><ArrowRight size={14}/></button>) : <p>No matching products. Try another search.</p>}</motion.div>}</AnimatePresence></label>
      <div className="store-header-actions"><div className="account-wrap"><button className="customer-account" title="Customer account options" aria-expanded={accountOpen} onClick={() => setAccountOpen(open => !open)}><UserRound size={18}/><span>Account</span></button><AnimatePresence>{accountOpen && <motion.div className="account-popover" initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}><strong>{customerProfile ? `Demo shopper ? ${customerProfile.name}` : "Shopping as a guest"}</strong><p>{customerProfile ? `${customerProfile.email} ? local preview profile only.` : "Customer sign-in and profile tools need a customer account service."}</p><button onClick={() => { setAccountOpen(false); setPage("orders"); }}>View demo orders <ArrowRight size={14}/></button>{customerProfile && <button onClick={onCustomerSignOut}>Exit demo profile <ArrowRight size={14}/></button>}<button onClick={() => { setAccountOpen(false); onAdminLogin(); }}>Store team sign in <ArrowRight size={14}/></button></motion.div>}</AnimatePresence></div><button className="store-icon-action wishlist-shortcut" onClick={() => setPage(page === "wishlist" ? "shop" : "wishlist")} aria-label={`Wishlist, ${wishlist.length} items`}><Heart size={19}/><i>{wishlist.length}</i></button><button className="store-cart-button" onClick={() => setCartOpen(true)} aria-label={`Open basket, ${itemCount} items`}><ShoppingBag size={19}/><span>Basket</span><AnimatePresence mode="popLayout" initial={false}><motion.b key={itemCount} initial={{ scale: .7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: .65, opacity: 0 }}>{itemCount}</motion.b></AnimatePresence></button><button className="store-theme" aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`} onClick={onToggleTheme}>{theme === "dark" ? <Sun size={17}/> : <Moon size={17}/>}</button></div>
    </header>
    <nav id="store-category-navigation" className={`store-category-nav ${mobileMenuOpen ? "nav-open" : ""}`} aria-label="Grocery categories"><div>{categoryList.map(item => <button key={item.label} className={activeCategory === item.label && page === "shop" ? "selected" : ""} onClick={() => selectCategory(item.label)}><span>{item.icon}</span>{item.label}</button>)}</div></nav>

    <main className="store-main">
      {page === "checkout" ? <section className="checkout-page"><button className="back-link" onClick={() => setPage("shop")}><ArrowLeft size={16}/> Back to shopping</button><div className="checkout-heading"><span className="store-eyebrow">A FEW DETAILS</span><h1>Let's get your groceries home.</h1><p>Checkout is a demo preview. No payment will be collected and no order will be sent to a store.</p></div><div className="checkout-grid"><form className="checkout-form" onSubmit={placeDemoOrder}><h2>Delivery details</h2><div className="checkout-fields"><label>Full name<input required value={checkoutForm.name} onChange={e => setCheckoutForm({ ...checkoutForm, name: e.target.value })} placeholder="Your name"/></label><label>Mobile number<input required pattern="[0-9+() -]{8,16}" value={checkoutForm.phone} onChange={e => setCheckoutForm({ ...checkoutForm, phone: e.target.value })} placeholder="10 digit mobile number"/></label><label className="wide-field">Delivery address<textarea required value={checkoutForm.address} onChange={e => setCheckoutForm({ ...checkoutForm, address: e.target.value })} placeholder="Flat, street, landmark, area" rows="3"/></label><label>Delivery date<input required type="date" min={new Date().toISOString().slice(0, 10)} value={checkoutForm.date} onChange={e => setCheckoutForm({ ...checkoutForm, date: e.target.value })}/></label><label>Delivery window<select value={checkoutForm.slot} onChange={e => setCheckoutForm({ ...checkoutForm, slot: e.target.value })}><option>9 AM – 12 PM</option><option>12 PM – 3 PM</option><option>3 PM – 6 PM</option><option>6 PM – 9 PM</option></select></label></div><fieldset className="demo-payment-method"><legend>Payment method</legend><label><input type="radio" name="payment-method" value="cod-demo" checked={paymentMethod === "cod-demo"} onChange={() => setPaymentMethod("cod-demo")}/> Cash on delivery (demo)</label><small>No payment or cash collection will be arranged by this preview.</small></fieldset>{checkoutError && <p className="checkout-error" role="alert">{checkoutError}</p>}<button className="place-demo-order" type="submit" disabled={!cartItems.length}>Place demo order · {money(total)}</button><small className="checkout-disclaimer">Demo only · no payment processed · inventory is not changed</small></form><OrderSummary items={cartItems} subtotal={subtotal} discount={discount} delivery={delivery} total={total} coupon={coupon} setCoupon={setCoupon} applyCoupon={applyCoupon} couponApplied={couponApplied} couponMessage={couponMessage} setCouponMessage={setCouponMessage} setCouponApplied={setCouponApplied}/></div></section> : page === "tracking" && selectedOrder ? <Tracking order={selectedOrder} onShop={showShop}/> : page === "orders" ? <section className="customer-panel history-panel"><button className="back-link" onClick={showShop}><ArrowLeft size={16}/> Continue shopping</button><span className="store-eyebrow">YOUR SUPERMART</span><h1>Recent demo orders</h1><p className="subtle-copy">Orders made in this browser are stored locally for preview.</p>{orders.length ? orders.map(order => <button className="order-history-row" key={order.id} onClick={() => { setSelectedOrder(order); setPage("tracking"); }}><span><strong>{order.id}</strong><small>{new Date(order.date).toLocaleDateString("en-IN")} · {order.items.length} items</small></span><span className="order-state">{order.status}</span><b>{money(order.total)}</b><ArrowRight size={17}/></button>) : <div className="empty-customer-state"><ShoppingBag/><strong>No orders yet</strong><button onClick={showShop}>Explore groceries</button></div>}</section> : <>
        <section className={`store-hero ${slides[heroSlide].tone}`} aria-label="Featured offer"><AnimatePresence mode="wait"><motion.div className="hero-slide-copy" key={heroSlide} initial={{ opacity: 0, x: reduceMotion ? 0 : 15 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: reduceMotion ? 0 : -10 }} transition={{ duration: .35 }}><span className="store-eyebrow"><i/> {slides[heroSlide].kicker}</span><h1>{slides[heroSlide].title}</h1><p>{slides[heroSlide].text}</p><button className="hero-shop-button" onClick={() => heroSlide === 1 ? selectCategory("Rice, Atta & Dal") : heroSlide === 2 ? startCheckout() : selectCategory("Fruits & Vegetables")}>{slides[heroSlide].action}<ArrowRight size={17}/></button></motion.div></AnimatePresence><motion.div className="hero-illustration" key={`art-${heroSlide}`} initial={{ opacity: 0, scale: .92 }} animate={{ opacity: 1, scale: 1 }}><span className="hero-glow"/><span className="hero-emoji">{slides[heroSlide].icon}</span><motion.span className="floating-grocery floating-one" animate={reduceMotion ? {} : { y: [0, -6, 0] }} transition={{ duration: 3.6, repeat: Infinity }}>🥑 <small>Picked fresh</small></motion.span><motion.span className="floating-grocery floating-two" animate={reduceMotion ? {} : { y: [0, 5, 0] }} transition={{ duration: 4.2, repeat: Infinity }}>✨ <small>Good value</small></motion.span></motion.div><div className="hero-controls"><button aria-label="Previous promotion" onClick={() => setHeroSlide(value => (value + 2) % 3)}><ArrowLeft size={16}/></button>{slides.map((slide, index) => <button key={slide.kicker} className={index === heroSlide ? "active" : ""} aria-label={`Show promotion ${index + 1}`} onClick={() => setHeroSlide(index)}/>) }<button aria-label="Next promotion" onClick={() => setHeroSlide(value => (value + 1) % 3)}><ArrowRight size={16}/></button></div></section>

        <section className="store-benefits"><div><Truck/><span><strong>Easy delivery</strong><small>Free over ₹499</small></span></div><div><Leaf/><span><strong>Fresh picks</strong><small>Quality for every day</small></span></div><div><BadgePercent/><span><strong>Smart savings</strong><small>Use SAVE10 at demo checkout</small></span></div><div><Clock3/><span><strong>Plan your drop</strong><small>Pick a delivery window</small></span></div></section>

        <div className="store-content-grid"><aside className="store-side-rail"><section className="category-tiles"><div className="store-section-heading"><div><span className="store-eyebrow">SHOP BY AISLE</span><h2>Popular categories</h2></div></div>{categoryList.slice(1, 7).map(item => <button key={item.label} className={activeCategory === item.label && page === "shop" ? "active" : ""} onClick={() => selectCategory(item.label)}><span>{item.icon}</span><b>{item.label}</b><ArrowRight size={14}/></button>)}</section><section className="side-offer"><span><BadgePercent size={16}/> TODAY'S EXTRA</span><strong>Save 10% on your basket</strong><p>Use the demo coupon <b>SAVE10</b> at checkout.</p><button onClick={() => { setCoupon("SAVE10"); setCouponApplied(true); setCouponMessage("10% demo discount will be applied at checkout."); setCartOpen(true); }}>Add coupon <ArrowRight size={14}/></button></section><button className="admin-entry-link" onClick={onAdminLogin}>Store team? <b>Open inventory dashboard <ArrowRight size={14}/></b></button><button className="orders-link" onClick={() => setPage("orders")}>Your demo orders <ArrowRight size={14}/></button></aside>

        <div className="store-main-column"><section className="store-deal-strip"><div className="deal-icon"><BadgePercent size={21}/></div><div><span className="store-eyebrow">A LITTLE EXTRA IN EVERY AISLE</span><strong>Use SAVE10 for 10% off your demo basket</strong><small>Delivery is free when your basket reaches ₹499.</small>{promotionCountdown !== null && <small className="promotion-countdown">Offer ends in {String(Math.floor(promotionCountdown / 3600)).padStart(2, "0")}:{String(Math.floor((promotionCountdown % 3600) / 60)).padStart(2, "0")}:{String(promotionCountdown % 60).padStart(2, "0")}</small>}</div><button onClick={() => { setCoupon("SAVE10"); setCouponApplied(true); setCouponMessage("10% demo discount will be applied at checkout."); setCartOpen(true); }}>Explore offer <ArrowRight size={15}/></button></section>

        <section className="store-products-section" id="shop-products"><div className="store-section-heading"><div><span className="store-eyebrow">{page === "wishlist" ? "SAVED FOR LATER" : activeCategory === "All groceries" ? "GOOD THINGS FOR YOUR HOME" : "FRESH FROM THIS AISLE"}</span><h2>{page === "wishlist" ? "Your wishlist" : activeCategory === "All groceries" ? "Today's good picks" : activeCategory}</h2></div><div className="product-heading-tools"><label><SlidersHorizontal size={14}/><select aria-label="Sort products" value={sort} onChange={event => setSort(event.target.value)}><option value="featured">Featured</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="name">Name</option>{hasPopularity && <option value="popular">Most popular</option>}{hasRatings && <option value="rating">Top rated</option>}</select></label><label className="price-filter-control"><span>Price</span><select aria-label="Filter by price" value={priceFilter} onChange={event => setPriceFilter(event.target.value)}><option value="any">Any price</option><option value="50">Up to &#8377;50</option><option value="100">Up to &#8377;100</option><option value="250">Up to &#8377;250</option><option value="500">Up to &#8377;500</option><option value="500+">&#8377;500+</option></select></label><button className="view-all-products" onClick={showShop}>View all <ArrowRight size={15}/></button></div></div>
          {loadError && <div className="store-error" role="alert">{loadError} <button onClick={loadProducts}>Retry</button></div>}{loading ? <div className="store-product-grid">{Array.from({ length: 6 }, (_, index) => <div className="product-skeleton" key={index}><i/><b/><small/></div>)}</div> : filteredProducts.length ? <motion.div layout className="store-product-grid">{filteredProducts.map((product, index) => <StoreProductCard key={product.id} product={product} index={index} quantity={cart.find(item => String(item.id) === String(product.id))?.quantity || 0} wished={wishlist.some(id => String(id) === String(product.id))} onAdd={addToCart} onStep={updateQuantity} onWish={toggleWish} onQuickView={openQuickView}/>)}</motion.div> : <div className="empty-customer-state"><ShoppingBag/><strong>{page === "wishlist" ? "Your wishlist is waiting" : activeCategory !== "All groceries" && categoryList.find(item => item.label === activeCategory)?.match.length === 0 ? "This aisle is coming soon" : "No matching groceries"}</strong><p>{page === "wishlist" ? "Tap the heart on a product to save it here." : "Try another category or search term."}</p><button onClick={showShop}>Browse all groceries</button></div>}
        </section>

        {page === "shop" && renderShelf("IN STOCK AND ON OFFER", "Today's deals", dealProducts)}
        {page === "shop" && renderShelf("CUSTOMER FAVORITES", "Best sellers", bestSellerProducts)}
        {page === "shop" && renderShelf("POPULAR RIGHT NOW", "Trending products", trendingProducts)}
        {page === "shop" && renderShelf("JUST ARRIVED", "Recently added", recentlyAddedProducts)}
        {page === "shop" && renderShelf("BASED ON YOUR BROWSING", "Recommended for you", recommendedProducts)}        {page === "shop" && recentlyViewedProducts.length > 0 && <section className="recent-products-section"><div className="store-section-heading"><div><span className="store-eyebrow">PICK UP WHERE YOU LEFT OFF</span><h2>Recently viewed</h2></div></div><motion.div layout className="store-product-grid">{recentlyViewedProducts.map((product, index) => <StoreProductCard key={`recent-${product.id}`} product={product} index={index} quantity={cart.find(item => String(item.id) === String(product.id))?.quantity || 0} wished={wishlist.some(id => String(id) === String(product.id))} onAdd={addToCart} onStep={updateQuantity} onWish={toggleWish} onQuickView={openQuickView}/>)}</motion.div></section>}        <section className="compact-promo-card"><span className="promo-sparkle">✳</span><div><span className="store-eyebrow">MADE FOR YOUR EVERYDAY</span><h2>Fill the pantry.<br/>Keep the good stuff close.</h2><p>Browse the products your store has in stock today.</p></div><button onClick={() => selectCategory("Rice, Atta & Dal")}>Shop pantry staples <ArrowRight size={15}/></button></section>
        </div></div>
      </>}
    </main>
    <footer className="store-footer"><button className="store-logo" onClick={showShop}><span className="store-logo-mark"><Leaf size={18}/></span><span>Super<span>Mart</span><small>GOOD THINGS, EVERY DAY</small></span></button><span>Everyday groceries, thoughtfully brought together.</span><button onClick={onAdminLogin}>Store team sign in</button><small>© {new Date().getFullYear()} SuperMart · Customer checkout is a demo preview</small></footer>

    <AnimatePresence>{cartOpen && <><motion.button className="drawer-scrim" aria-label="Close basket" onClick={() => setCartOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}/><motion.aside className="basket-drawer" initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 320, damping: 34 }}><div className="drawer-heading"><div><span className="store-eyebrow">YOUR EVERYDAY ESSENTIALS</span><h2>Your basket <small>({itemCount})</small></h2></div><button onClick={() => setCartOpen(false)} aria-label="Close basket"><X size={19}/></button></div>{cartItems.length ? <><div className="drawer-items">{cartItems.map(({ product, quantity }) => <div className="drawer-item" key={product.id}><img src={productImage(product)} alt=""/><div className="drawer-item-info"><strong>{product.name}</strong><small>{money(productPrice(product))} each · {product.quantity} in stock</small><div className="stepper"><button onClick={() => updateQuantity(product, -1)} aria-label={`Remove one ${product.name}`}><Minus size={14}/></button><b>{quantity}</b><button onClick={() => updateQuantity(product, 1)} disabled={quantity >= product.quantity} aria-label={`Add one ${product.name}`}><Plus size={14}/></button></div></div><strong>{money(productPrice(product) * quantity)}</strong></div>)}</div><div className="drawer-coupon"><label htmlFor="drawer-coupon">Have a coupon?</label><div><input id="drawer-coupon" value={coupon} onChange={event => setCoupon(event.target.value)} placeholder="Enter code"/><button onClick={applyCoupon}>Apply</button></div>{couponMessage && <small className={couponApplied ? "coupon-success" : "coupon-error"}>{couponMessage}</small>}</div><OrderSummary items={cartItems} subtotal={subtotal} discount={discount} delivery={delivery} total={total} compact/><button className="checkout-button" onClick={startCheckout}>Continue to checkout <ArrowRight size={17}/></button><small className="demo-checkout-note">Demo checkout · no payment collected</small></> : <div className="empty-basket"><span><ShoppingCart size={26}/></span><strong>Your basket is looking fresh.</strong><p>Add a few favourites and they’ll show up here.</p><button onClick={() => setCartOpen(false)}>Explore groceries</button></div>}</motion.aside></>}</AnimatePresence>

    <AnimatePresence>{quickProduct && <><motion.button className="modal-scrim" aria-label="Close quick view" onClick={() => setQuickProduct(null)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}/><motion.div className="quick-view-modal" role="dialog" aria-modal="true" aria-labelledby="quick-title" initial={{ opacity: 0, scale: .96, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: .97 }}><button className="quick-close" onClick={() => setQuickProduct(null)} aria-label="Close"><X size={19}/></button><img src={productImage(quickProduct)} alt={quickProduct.name}/><div className="quick-view-copy"><span className="store-eyebrow">{quickProduct.category}</span><h2 id="quick-title">{quickProduct.name}</h2><p>Available from your store's current inventory. Stock levels update with the store catalogue.</p><div className="quick-price"><span><strong>{money(productPrice(quickProduct))}</strong>{productOriginalPrice(quickProduct) > productPrice(quickProduct) && <del>{money(productOriginalPrice(quickProduct))}</del>}</span><small>{quickProduct.quantity > 0 ? `${quickProduct.quantity} available` : "Out of stock"}</small></div><motion.button className="checkout-button" disabled={!quickProduct.quantity} onClick={() => { addToCart(quickProduct); setQuickProduct(null); }} whileTap={{ scale: .97 }}>Add to basket <Plus size={16}/></motion.button><motion.button className="buy-now-button" disabled={!quickProduct.quantity} onClick={() => buyNow(quickProduct)} whileTap={{ scale: .97 }}>Buy now <ArrowRight size={16}/></motion.button></div></motion.div></>}</AnimatePresence>
    <AnimatePresence>{toast && <motion.div className="store-toast" role="status" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}><Check size={16}/>{toast}</motion.div>}</AnimatePresence>
  </div>;
}

function OrderSummary({ items, subtotal, discount, delivery, total, coupon, setCoupon, applyCoupon, couponApplied, couponMessage, compact = false }) {
  return <section className={`order-summary ${compact ? "compact-summary" : ""}`}><h2>Order summary</h2>{!compact && <div className="summary-lines">{items.map(item => <div key={item.product.id}><span>{item.product.name} × {item.quantity}</span><b>{money(productPrice(item.product) * item.quantity)}</b></div>)}</div>}{!compact && <div className="checkout-coupon"><label htmlFor="checkout-coupon">Demo coupon</label><div><input id="checkout-coupon" value={coupon} onChange={event => setCoupon(event.target.value)} placeholder="SAVE10"/><button type="button" onClick={applyCoupon}>Apply</button></div>{couponMessage && <small className={couponApplied ? "coupon-success" : "coupon-error"}>{couponMessage}</small>}</div>}<div className="delivery-progress"><div><span>{subtotal >= 499 ? "Free delivery unlocked" : "Free delivery"}</span><b>{subtotal >= 499 ? "You qualify" : `${money(499 - subtotal)} away`}</b></div><div className="delivery-progress-track"><i style={{ width: `${Math.min(subtotal / 499 * 100, 100)}%` }}/></div></div><div className="summary-totals"><div><span>Subtotal</span><b>{money(subtotal)}</b></div>{discount > 0 && <div className="discount-line"><span>Demo discount (10%)</span><b>−{money(discount)}</b></div>}<div><span>Delivery</span><b>{delivery ? money(delivery) : <em>FREE</em>}</b></div><div className="summary-grand-total"><strong>Total</strong><strong>{money(total)}</strong></div><small>{subtotal >= 499 ? "Your order qualifies for free delivery." : `Add ${money(499 - subtotal)} for free delivery.`}</small></div></section>;
}
