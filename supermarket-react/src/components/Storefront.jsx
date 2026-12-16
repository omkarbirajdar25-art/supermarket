import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, BadgePercent, Check, ChevronDown, Clock3, Flame, Heart, Leaf, MapPin, Menu, Minus, Moon, Plus, Printer, Search, ShoppingBag, ShoppingCart, SlidersHorizontal, Sparkles, Star, Sun, Truck, UserRound, X } from "lucide-react";
import { productService } from "../services/productService";
import { orderService } from "../services/orderService";
import { categoryService } from "../services/categoryService";
import { wishlistService } from "../services/wishlistService";
import { cartService } from "../services/cartService";
import { appConfig } from "../config/appConfig";
import { getProductPhoto, productPlaceholderUrl } from "../data/productPhotos";
import "./Storefront.css";

const categoryList = [
  { label: "All groceries", icon: "🛒", match: [] },
  { label: "Fruits & Vegetables", icon: "🥬", match: ["Fruits", "Vegetables"] },
  { label: "Dairy & Bakery", icon: "🥛", match: ["Dairy", "Bakery"] },
  { label: "Rice, Atta & Dal", icon: "🌾", match: ["Grocery"] },
  { label: "Snacks & Beverages", icon: "🥨", match: ["Snacks", "Beverages"] },
  { label: "Personal Care", icon: "🧴", match: ["Personal Care"] },
  { label: "Household Essentials", icon: "🧺", match: ["Household"] },
  { label: "Frozen Foods", icon: "❄️", match: ["Frozen"] },
  { label: "Baby Care", icon: "🧸", match: ["Baby Care"] },
  { label: "Cleaning Products", icon: "🧹", match: ["Cleaning"] },
  { label: "Cooking Essentials", icon: "🫒", match: ["Grocery"] },
];

const categoryColors = {
  Grocery: "sand",
  Dairy: "blue",
  Bakery: "orange",
  Fruits: "green",
  Vegetables: "green",
  "Personal Care": "purple",
  Snacks: "pink",
  Beverages: "blue",
  Household: "sand",
  Frozen: "blue",
  "Baby Care": "pink",
  Cleaning: "green",
};

const money = value => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value || 0);
const productPrice = product => Number(product.sellingPrice ?? product.price) || 0;
const productOriginalPrice = product => Number(product.originalPrice ?? product.mrp) || 0;
const productDiscount = product => Number(product.discountPercent) || (productOriginalPrice(product) > productPrice(product) ? Math.round((1 - productPrice(product) / productOriginalPrice(product)) * 100) : 0);
const safeRead = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };

function productImage(product) {
  return getProductPhoto(product) || productPlaceholderUrl;
}

function ProductImage({ product, ...props }) {
  const hasPhoto = Boolean(getProductPhoto(product));
  return <img {...props} className={[props.className, hasPhoto ? "" : "is-product-placeholder"].filter(Boolean).join(" ")} src={productImage(product)} alt={props.alt || product.name || "Grocery product"} loading={props.loading || "lazy"} onError={event => {
    event.currentTarget.classList.add("is-product-placeholder");
    if (event.currentTarget.src !== new URL(productPlaceholderUrl, window.location.href).href) {
      event.currentTarget.src = productPlaceholderUrl;
    }
  }} />;
}

function StoreProductCard({ product, quantity, wished, onAdd, onStep, onWish, onQuickView, index }) {
  const available = Math.max(0, Number(product.quantity) || 0);
  const status = available === 0 ? "Sold out" : available <= 10 ? "Low stock" : "In stock";
  const currentPrice = productPrice(product);
  const originalPrice = productOriginalPrice(product);
  const discount = productDiscount(product);
  const rating = Number(product.rating) || 0;
  return (
    <motion.article className="store-product-card" layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index * .03, .18) }} whileHover={{ y: -4 }}>
      <div className={`store-product-photo ${categoryColors[product.category] || "green"}`} onClick={() => onQuickView(product)} role="button" tabIndex={0} onKeyDown={event => event.key === "Enter" && onQuickView(product)}>
        <ProductImage product={product} alt={product.name} />
        <span className={`stock-pill ${available === 0 ? "unavailable" : available <= 10 ? "limited" : ""}`}>{status}</span>
        {discount > 0 && <span className="product-discount-pill">{discount}% OFF</span>}
        <motion.button className={`wish-button ${wished ? "is-wished" : ""}`} type="button" aria-label={wished ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`} onClick={event => { event.stopPropagation(); onWish(product.id); }} whileTap={{ scale: .82 }}><Heart size={17} fill={wished ? "currentColor" : "none"}/></motion.button>
        <button className="quick-view-button" type="button" onClick={event => { event.stopPropagation(); onQuickView(product); }}>Quick view</button>
      </div>
      <div className="store-product-info">
        <div className="product-meta-line">
          <span className="product-brand">{product.brand || product.category || "SuperMart select"}</span>
          {product.unit && <span className="product-unit">{product.unit}</span>}
        </div>
        <h3 title={product.name}>{product.name}</h3>
        {rating > 0 && (
          <div className="product-rating">
            <Star size={12} fill="currentColor"/><b>{rating.toFixed(1)}</b>
            {Number(product.reviewCount) > 0 && <small>({Number(product.reviewCount).toLocaleString("en-IN")})</small>}
          </div>
        )}
        <div className="product-card-bottom">
          <div className="product-price-stack">
            <span><strong>{money(currentPrice)}</strong>{originalPrice > currentPrice && <del>{money(originalPrice)}</del>}</span>
            <small>{available > 0 ? `${available} available` : "Currently unavailable"}</small>
          </div>
          {quantity > 0 ? (
            <div className="stepper compact-stepper">
              <button onClick={() => onStep(product, -1)} aria-label={`Remove one ${product.name}`}><Minus size={13}/></button>
              <b>{quantity}</b>
              <button onClick={() => onStep(product, 1)} disabled={quantity >= available} aria-label={`Add one ${product.name}`}><Plus size={13}/></button>
            </div>
          ) : (
            <motion.button className="add-product-button" onClick={() => onAdd(product)} disabled={!available} whileHover={{ scale: 1.04 }} whileTap={{ scale: .95 }}><Plus size={15}/> Add</motion.button>
          )}
        </div>
      </div>
    </motion.article>
  );
}

function ProductShelf({ eyebrow, title, subtitle, items, cart, wishlist, onAdd, onStep, onWish, onQuickView, onViewAll, badgeIcon = null }) {
  if (!items.length) return null;
  return (
    <section className="store-shelf-section">
      <div className="store-section-heading">
        <div>
          <span className="store-eyebrow">{badgeIcon}{eyebrow}</span>
          <h2>{title}</h2>
          {subtitle && <p className="shelf-subtitle">{subtitle}</p>}
        </div>
        {onViewAll && (
          <button type="button" className="view-all-products" onClick={onViewAll}>
            View all <ArrowRight size={15}/>
          </button>
        )}
      </div>
      <div className="store-product-grid shelf-grid">
        {items.map((product, index) => (
          <StoreProductCard
            key={`${title}-${product.id}`}
            product={product}
            index={index}
            quantity={cart.find(item => String(item.id) === String(product.id))?.quantity || 0}
            wished={wishlist.some(id => String(id) === String(product.id))}
            onAdd={onAdd}
            onStep={onStep}
            onWish={onWish}
            onQuickView={onQuickView}
          />
        ))}
      </div>
    </section>
  );
}

function Tracking({ order, onShop, onCancelOrder, cancelling }) {
  const steps = ["Order placed", "Confirmed", "Packed", "Out for delivery", "Delivered"];
  const statusIndexMap = {
    "Order placed": 0,
    Placed: 0,
    Confirmed: 1,
    Packed: 2,
    "Out for delivery": 3,
    Delivered: 4,
  };
  const isCancelled = order.status === "Cancelled";
  const canCancel = ["Order placed", "Placed", "Confirmed"].includes(order.status || "Placed");
  const active = statusIndexMap[order.status] ?? 1;
  const isDemo = order.demo ?? appConfig.useSeedData;
  const subtotal = Number(order.subtotal ?? order.items.reduce((sum, item) => sum + item.price * item.quantity, 0));
  const discount = Number(order.discount ?? 0);
  const delivery = Number(order.delivery ?? 0);
  const estimatedDate = order.deliveryDate
    ? new Date(`${order.deliveryDate}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })
    : "Next available slot";

  return (
    <section className="customer-panel order-panel">
      <div className="order-panel-top">
        <button className="back-link" onClick={onShop}><ArrowLeft size={16}/> Continue shopping</button>
        <div className="order-panel-actions">
          {canCancel && (
            <button type="button" className="cancel-order-button" disabled={cancelling} onClick={() => onCancelOrder(order)}>
              {cancelling ? "Cancelling..." : "Cancel order"}
            </button>
          )}
          <button type="button" className="receipt-print-button" onClick={() => window.print()}><Printer size={15}/> Print receipt</button>
        </div>
      </div>
      <div className={`order-success ${isCancelled ? "is-cancelled" : ""}`}>
        <span>{isCancelled ? <X size={26}/> : <Check size={26}/>}</span>
        <div>
          <p>{isCancelled ? "ORDER CANCELLED" : isDemo ? "DEMO ORDER CONFIRMED" : "ORDER CONFIRMED"}</p>
          <h1>{isCancelled ? "This order was cancelled." : "Thank you! Your order is confirmed."}</h1>
          <small>
            {isCancelled
              ? "Reserved items have been returned to store inventory."
              : isDemo
                ? "This is a local demo order saved in your browser; store inventory has been updated locally."
                : "The store has accepted your order. Check order history for the latest status."}
            {!isCancelled && isDemo && order.paymentMethod === "cash_on_delivery" ? " Cash on delivery (demo) selected; no real payment is collected." : ""}
          </small>
        </div>
      </div>
      <div className="order-meta">
        <div><small>ORDER ID</small><strong>{order.id}</strong></div>
        <div><small>PLACED</small><strong>{new Date(order.date).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</strong></div>
        <div><small>ESTIMATED DELIVERY</small><strong>{estimatedDate} · {order.slot}</strong></div>
        <div><small>{isDemo ? "DEMO TOTAL" : "ORDER TOTAL"}</small><strong>{money(order.total)}</strong></div>
      </div>
      {!isCancelled && (
        <>
          <h2>Order progress</h2>
          <div className="tracking-steps">
            {steps.map((step, index) => (
              <div className={`tracking-step ${index <= active ? "complete" : ""}`} key={step}>
                <span>{index < active ? <Check size={14}/> : index + 1}</span>
                <small>{step}</small>
              </div>
            ))}
          </div>
        </>
      )}
      <div className="ordered-items">
        <h2>Items &amp; bill summary</h2>
        {order.items.map(item => (
          <div key={item.id}>
            <span>{item.name} <small>× {item.quantity}</small></span>
            <strong>{money(item.price * item.quantity)}</strong>
          </div>
        ))}
        <div className="bill-breakdown">
          <span>Subtotal</span><strong>{money(subtotal)}</strong>
        </div>
        {discount > 0 && (
          <div className="bill-breakdown discount">
            <span>Coupon discount{order.couponCode ? ` (${order.couponCode})` : ""}</span><strong>−{money(discount)}</strong>
          </div>
        )}
        <div className="bill-breakdown">
          <span>Delivery</span><strong>{delivery ? money(delivery) : "FREE"}</strong>
        </div>
        <div className="bill-breakdown total">
          <strong>Total ({order.paymentMethod === "cash_on_delivery" ? "Cash on delivery" : "Paid"})</strong>
          <strong>{money(order.total)}</strong>
        </div>
      </div>
    </section>
  );
}

export default function Storefront({ theme, onToggleTheme, onAdminLogin, onCustomerLogin, customerProfile, onCustomerSignOut }) {
  const reduceMotion = useReducedMotion();
  const initialPath = window.location.pathname;
  const initialCategorySlug = initialPath.startsWith('/category/') ? initialPath.split('/')[2] : '';
  const initialProductId = initialPath.startsWith('/product/') ? initialPath.split('/')[2] : null;
  const initialStorePage = initialPath === '/cart' ? 'cart' : initialPath === '/checkout' ? 'checkout' : initialPath.startsWith('/orders') ? (initialPath.split('/')[2] ? 'tracking' : 'orders') : initialPath === '/wishlist' ? 'wishlist' : initialProductId ? 'product' : 'shop';
  const requestedCategory = new URLSearchParams(window.location.search).get("category");
  const [categories, setCategories] = useState(categoryList);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeCategory, setActiveCategory] = useState(() => categoryList.find(item => item.label === requestedCategory || item.label.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-') === initialCategorySlug)?.label || "All groceries");
  const [sort, setSort] = useState("featured");
  const [priceFilter, setPriceFilter] = useState("any");
  const [brandFilter, setBrandFilter] = useState('any');
  const [discountOnly, setDiscountOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [listView, setListView] = useState(false);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [detailPincode, setDetailPincode] = useState('');
  const [detailPincodeNotice, setDetailPincodeNotice] = useState('');
  const [searchCategory, setSearchCategory] = useState('All groceries');
  const [catalogPage, setCatalogPage] = useState(1);
  const [cart, setCart] = useState(() => safeRead("supermart.customer.cart.v1", []));
  const [cartSyncUser, setCartSyncUser] = useState("");
  const [wishlist, setWishlist] = useState(() => safeRead("supermart.customer.wishlist.v1", []));
  const [recentlyViewed, setRecentlyViewed] = useState(() => safeRead("supermart.customer.recent.v1", []));
  const [orders, setOrders] = useState(() => appConfig.useSeedData ? safeRead("supermart.customer.orders.v1", []) : []);
  const [ordersLoaded, setOrdersLoaded] = useState(appConfig.useSeedData);
  const [ordersRevision, setOrdersRevision] = useState(0);
  const [ordersError, setOrdersError] = useState("");
  const [page, setPageState] = useState(initialStorePage);
  const [detailProductId, setDetailProductId] = useState(initialProductId);
  const ordersLoading = !appConfig.useSeedData && Boolean(customerProfile) && page === "orders" && !ordersLoaded && !ordersError;
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [trackingOrderId, setTrackingOrderId] = useState(initialPath.startsWith('/orders/') ? initialPath.split('/')[2] : null);
  const [cancellingOrder, setCancellingOrder] = useState(false);
  const [quickProduct, setQuickProduct] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [addressOpen, setAddressOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState(() => safeRead("supermart.customer.addresses.v1", ["Mumbai 400001"]));
  const [address, setAddress] = useState(() => localStorage.getItem("supermart.customer.address.v1") || "Mumbai 400001");
  const [pincodeInput, setPincodeInput] = useState(() => (localStorage.getItem("supermart.customer.address.v1") || "Mumbai 400001").match(/\b\d{6}\b/)?.[0] || "400001");
  const [addingAddress, setAddingAddress] = useState(false);
  const [newAddressInput, setNewAddressInput] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroSlide, setHeroSlide] = useState(0);
  const [clock, setClock] = useState(() => Date.now());
  const [coupon, setCoupon] = useState("");
  const [appliedCouponCode, setAppliedCouponCode] = useState("");
  const [couponMessage, setCouponMessage] = useState("");
  const [checkoutError, setCheckoutError] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash_on_delivery");
  const [toast, setToast] = useState("");
  const [checkoutForm, setCheckoutForm] = useState({ name: "", phone: "", address: "", date: "", slot: "9 AM – 12 PM" });
  const searchInputRef = useRef(null);
  const heroTouchStart = useRef(null);
  const addressWrapRef = useRef(null);
  const accountWrapRef = useRef(null);

  const setPage = nextPage => {
    setPageState(nextPage);
    const route = nextPage === 'cart' ? '/cart' : nextPage === 'checkout' ? '/checkout' : nextPage === 'orders' ? '/orders' : nextPage === 'wishlist' ? '/wishlist' : nextPage === 'product' && detailProductId ? `/product/${encodeURIComponent(detailProductId)}` : nextPage === 'tracking' && (trackingOrderId || selectedOrder?.id) ? `/orders/${encodeURIComponent(trackingOrderId || selectedOrder.id)}` : '/shop';
    if (window.location.pathname !== route) window.history.pushState({}, '', route);
  };

  const loadProducts = useCallback(async () => {
    try { setLoadError(""); setProducts(await productService.list()); }
    catch (error) { setLoadError(error.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { const timer = window.setTimeout(loadProducts, 0); window.addEventListener("focus", loadProducts); return () => { window.clearTimeout(timer); window.removeEventListener("focus", loadProducts); }; }, [loadProducts]);
  useEffect(() => {
    if (appConfig.useSeedData || query.trim().length < 2) return undefined;
    let active = true;
    const timer = window.setTimeout(() => productService.list({ search: query.trim() }).then(rows => { if (active) setProducts(rows); }).catch(error => { if (active) setLoadError(error.message); }), 280);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query]);
  useEffect(() => {
    let active = true;
    categoryService.list().then(rows => {
      if (!active || !Array.isArray(rows)) return;
      const entries = [...new Map(rows.map(row => {
        const name = typeof row === 'string' ? row : row.name;
        const existing = categoryList.find(item => item.match.includes(name));
        const entry = existing || { label: name, icon: '🛒', match: [name] };
        return [entry.label, entry];
      })).values()];
      setCategories([categoryList[0], ...entries]);
      if (initialCategorySlug) {
        const match = entries.find(item => item.label.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') === initialCategorySlug || item.match.some(name => name.toLowerCase() === initialCategorySlug.replaceAll('-', ' ')));
        if (match) setActiveCategory(match.label);
      }
    }).catch(() => {});
    return () => { active = false; };
  }, [initialCategorySlug]);
  useEffect(() => {
    const onPopState = () => {
      const path = window.location.pathname;
      setPageState(path === '/cart' ? 'cart' : path === '/checkout' ? 'checkout' : path.startsWith('/orders') ? (path.split('/')[2] ? 'tracking' : 'orders') : path === '/wishlist' ? 'wishlist' : path.startsWith('/product/') ? 'product' : 'shop');
      setDetailProductId(path.startsWith('/product/') ? path.split('/')[2] : null);
      if (path.startsWith('/category/')) {
        const slug = path.split('/')[2];
        const category = categories.find(item => item.label.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-') === slug);
        if (category) setActiveCategory(category.label);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [categories]);
  useEffect(() => {
    if (appConfig.useSeedData || !customerProfile) return undefined;
    let active = true;
    cartService.list().then(items => {
      if (active && Array.isArray(items)) {
        setCart(items.map(item => ({ id: item.id, quantity: Number(item.quantity) })));
        setCartSyncUser(customerProfile.email);
      }
    }).catch(error => { if (active) setToast(error.message); });
    return () => { active = false; };
  }, [customerProfile]);
  useEffect(() => {
    if (appConfig.useSeedData || !customerProfile || cartSyncUser !== customerProfile.email) return undefined;
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        await cartService.clear();
        for (const item of cart) {
          if (!active) return;
          await cartService.save({ id: item.id, quantity: item.quantity });
        }
      } catch (error) {
        if (active) setToast(error.message);
      }
    }, 180);
    return () => { active = false; window.clearTimeout(timer); };
  }, [cart, cartSyncUser, customerProfile]);
  useEffect(() => { if (appConfig.useSeedData) localStorage.setItem("supermart.customer.cart.v1", JSON.stringify(cart)); }, [cart]);
  useEffect(() => {
    if (appConfig.useSeedData || !customerProfile) return undefined;
    let active = true;
    wishlistService.list().then(ids => { if (active && Array.isArray(ids)) setWishlist(ids); }).catch(() => {});
    return () => { active = false; };
  }, [customerProfile]);
  useEffect(() => { localStorage.setItem("supermart.customer.wishlist.v1", JSON.stringify(wishlist)); }, [wishlist]);
  useEffect(() => { localStorage.setItem("supermart.customer.recent.v1", JSON.stringify(recentlyViewed)); }, [recentlyViewed]);
  useEffect(() => { localStorage.setItem("supermart.customer.address.v1", address); }, [address]);
  useEffect(() => { localStorage.setItem("supermart.customer.addresses.v1", JSON.stringify(savedAddresses)); }, [savedAddresses]);
  useEffect(() => { if (appConfig.useSeedData) localStorage.setItem("supermart.customer.orders.v1", JSON.stringify(orders)); }, [orders]);
  useEffect(() => {
    if (appConfig.useSeedData || !customerProfile || !['orders', 'tracking'].includes(page)) return undefined;
    let active = true;
    orderService.list()
      .then(records => {
        if (!Array.isArray(records)) throw new Error("The orders API must return a list of orders.");
        if (active) { setOrders(records); setOrdersLoaded(true); }
      })
      .catch(error => { if (active) setOrdersError(error.message); });
    return () => { active = false; };
  }, [page, customerProfile, ordersRevision]);
  useEffect(() => {
    if (!appConfig.useSeedData || page !== "orders") return undefined;
    orderService.list().then(records => {
      if (Array.isArray(records)) setOrders(records);
    }).catch(() => {});
    return undefined;
  }, [page]);
  useEffect(() => {
    function handleKeyDown(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      } else if (event.key === "Escape") {
        setAddressOpen(false);
        setAccountOpen(false);
        setAddingAddress(false);
        setSearchFocused(false);
      }
    }
    function handleClickOutside(event) {
      if (addressOpen && addressWrapRef.current && !addressWrapRef.current.contains(event.target)) {
        setAddressOpen(false);
        setAddingAddress(false);
      }
      if (accountOpen && accountWrapRef.current && !accountWrapRef.current.contains(event.target)) {
        setAccountOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [addressOpen, accountOpen]);
  useEffect(() => { if (!toast) return undefined; const timer = setTimeout(() => setToast(""), 2400); return () => clearTimeout(timer); }, [toast]);
  useEffect(() => { const timer = setInterval(() => setHeroSlide(index => (index + 1) % 3), 6500); return () => clearInterval(timer); }, []);
  useEffect(() => { if (!quickProduct) return undefined; const handler = event => event.key === "Escape" && setQuickProduct(null); window.addEventListener("keydown", handler); return () => window.removeEventListener("keydown", handler); }, [quickProduct]);

  const cartItems = useMemo(() => cart.map(item => ({ ...item, product: products.find(product => String(product.id) === String(item.id)) })).filter(item => item.product), [cart, products]);
  const activeTrackingOrder = orders.find(order => String(order.id) === String(trackingOrderId)) || selectedOrder;
  const itemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartItems.reduce((sum, item) => sum + productPrice(item.product) * item.quantity, 0);
  const discount = appliedCouponCode === "SAVE10"
    ? Math.round(subtotal * 0.1)
    : appliedCouponCode === "FRESH50" && subtotal >= 500
      ? 50
      : 0;
  const delivery = subtotal === 0 || subtotal >= 499 ? 0 : 40;
  const total = Math.max(0, subtotal - discount + delivery);

  const filteredProducts = useMemo(() => {
    const category = categories.find(item => item.label === activeCategory);
    const filtered = products.filter(product => {
      const matchesCategory = activeCategory === "All groceries" || category?.match.includes(product.category);
      const matchesQuery = `${product.name} ${product.category} ${product.brand || ""}`.toLowerCase().includes(query.toLowerCase());
      const available = Number(product.quantity) > 0;
      const matchesPage = page !== "wishlist" || wishlist.some(id => String(id) === String(product.id));
      const price = productPrice(product);
      const matchesPrice = priceFilter === "any" || (priceFilter === "500+" ? price >= 500 : price <= Number(priceFilter));
      const matchesBrand = brandFilter === 'any' || product.brand === brandFilter;
      const matchesDiscount = !discountOnly || productDiscount(product) > 0;
      return matchesCategory && matchesQuery && matchesPage && matchesPrice && matchesBrand && matchesDiscount && (!inStockOnly || available);
    });
    if (sort === "price-low") filtered.sort((a, b) => productPrice(a) - productPrice(b));
    if (sort === "price-high") filtered.sort((a, b) => productPrice(b) - productPrice(a));
    if (sort === "name") filtered.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "popular") filtered.sort((a, b) => Number(b.popularity ?? b.soldCount ?? 0) - Number(a.popularity ?? a.soldCount ?? 0));
    if (sort === "rating") filtered.sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
    if (sort === "discount") filtered.sort((a, b) => productDiscount(b) - productDiscount(a));
    return filtered;
  }, [products, activeCategory, query, sort, page, wishlist, priceFilter, categories, brandFilter, discountOnly, inStockOnly]);

  const inStockProducts = useMemo(() => products.filter(product => Number(product.quantity) > 0), [products]);
  const bestDeals = useMemo(() => [...inStockProducts].filter(p => productDiscount(p) > 0).sort((a, b) => productDiscount(b) - productDiscount(a)).slice(0, 5), [inStockProducts]);
  const bestSellers = useMemo(() => [...inStockProducts].sort((a, b) => Number(b.soldCount ?? b.popularity ?? 0) - Number(a.soldCount ?? a.popularity ?? 0)).slice(0, 5), [inStockProducts]);
  const trendingProducts = useMemo(() => inStockProducts.filter(p => p.isTrending).slice(0, 5), [inStockProducts]);
  const recommendedProducts = useMemo(() => inStockProducts.filter(p => p.isRecommended).slice(0, 5), [inStockProducts]);
  const recentlyAddedProducts = useMemo(() => [...inStockProducts].sort((a, b) => Number(b.id) - Number(a.id)).slice(0, 5), [inStockProducts]);
  const bundleItems = useMemo(() => [101, 102, 103, 107].map(id => inStockProducts.find(p => Number(p.id) === id)).filter(Boolean), [inStockProducts]);

  const catalogPageCount = Math.max(1, Math.ceil(filteredProducts.length / 10));
  const visibleCatalogPage = Math.min(catalogPage, catalogPageCount);
  const pageProducts = filteredProducts.slice((visibleCatalogPage - 1) * 10, visibleCatalogPage * 10);
  const searchSuggestions = (query.trim()
    ? products.filter(product => `${product.name} ${product.category} ${product.brand || ""}`.toLowerCase().includes(query.trim().toLowerCase()) && (searchCategory === 'All groceries' || product.category === searchCategory))
    : inStockProducts).slice(0, 5);
  const hasPopularity = products.some(product => Number(product.popularity ?? product.soldCount) > 0);
  const hasRatings = products.some(product => Number(product.rating) > 0);
  const recentlyViewedProducts = recentlyViewed.map(id => products.find(product => String(product.id) === String(id))).filter(Boolean);
  const showCuratedShelves = page === "shop" && activeCategory === "All groceries" && !query.trim() && priceFilter === "any" && sort === "featured";

  const promotionExpiry = products.map(product => ({ product, expiry: Date.parse(product.promotionExpiresAt ?? product.offerExpiresAt ?? "") }))
    .filter(item => productDiscount(item.product) > 0 && Number.isFinite(item.expiry) && item.expiry > clock)
    .sort((a, b) => a.expiry - b.expiry)[0]?.expiry ?? new Date(clock).setHours(23, 59, 59, 999);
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
  const addBundleToCart = () => {
    let addedCount = 0;
    bundleItems.forEach(item => {
      const currentQty = cart.find(entry => String(entry.id) === String(item.id))?.quantity || 0;
      if (currentQty < Number(item.quantity)) {
        updateQuantity(item, 1);
        addedCount += 1;
      }
    });
    if (addedCount > 0) setToast(`Added ${addedCount} essentials to your basket`);
  };
  const toggleWish = async id => {
    const exists = wishlist.some(value => String(value) === String(id));
    if (!appConfig.useSeedData && !customerProfile) { onCustomerLogin(); return; }
    try {
      if (exists) await wishlistService.remove(id); else await wishlistService.add(id);
      setWishlist(current => exists ? current.filter(value => String(value) !== String(id)) : [...current, id]);
    } catch (error) { setToast(error.message); }
  };
  const openQuickView = product => { setRecentlyViewed(current => [product.id, ...current.filter(id => String(id) !== String(product.id))].slice(0, 8)); setQuickProduct(product); };
  const selectCategory = label => { setActiveCategory(label); setCatalogPage(1); setPageState('shop'); setMobileMenuOpen(false); window.history.pushState({}, '', label === 'All groceries' ? '/shop' : `/category/${encodeURIComponent(label.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))}`); document.getElementById("shop-products")?.scrollIntoView({ behavior: reduceMotion ? "instant" : "smooth", block: "start" }); };
  const openProductPage = product => { setDetailProductId(product.id); setPageState('product'); window.history.pushState({}, '', `/product/${encodeURIComponent(product.id)}`); window.scrollTo({ top: 0, behavior: reduceMotion ? 'instant' : 'smooth' }); };
  const applyCoupon = (codeOverride = null) => {
    const normalized = (codeOverride ?? coupon).trim().toUpperCase();
    if (normalized === "SAVE10") {
      setCoupon("SAVE10");
      setAppliedCouponCode("SAVE10");
      setCouponMessage("SAVE10 applied. The final discount is confirmed at checkout.");
    } else if (normalized === "FRESH50") {
      if (subtotal < 500) {
        setAppliedCouponCode("");
        setCouponMessage("FRESH50 requires a subtotal of at least ₹500.");
      } else {
        setCoupon("FRESH50");
        setAppliedCouponCode("FRESH50");
        setCouponMessage("FRESH50 applied. The final discount is confirmed at checkout.");
      }
    } else {
      setAppliedCouponCode("");
      setCouponMessage("Try SAVE10 (10% off) or FRESH50 (₹50 off ₹500+).");
    }
  };
  const startCheckout = () => {
    setCheckoutError("");
    setCheckoutForm(current => ({
      ...current,
      name: current.name || customerProfile?.name || "",
      address: current.address || address.replace(/^Home · /, ""),
      date: current.date || new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    }));
    setCartOpen(false);
    setPage("checkout");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const placeDemoOrder = async event => {
    event.preventDefault(); setCheckoutError("");
    const stale = cartItems.find(item => Number(item.product.quantity) < item.quantity);
    if (stale) { setCheckoutError(`${stale.product.name} no longer has enough stock. Please update your basket.`); loadProducts(); return; }
    const orderRequest = {
      customer: { name: checkoutForm.name.trim(), phone: checkoutForm.phone.trim(), address: checkoutForm.address.trim(), email: customerProfile?.email || "" },
      deliveryDate: checkoutForm.date,
      slot: checkoutForm.slot,
      paymentMethod,
      couponCode: appliedCouponCode,
      subtotal,
      discount,
      delivery,
      total,
      items: cartItems.map(item => ({ id: item.product.id, name: item.product.name, price: productPrice(item.product), quantity: item.quantity })),
    };
    try {
      const saved = await orderService.create(orderRequest);
      const order = { ...orderRequest, ...saved, items: saved.items || orderRequest.items, slot: saved.slot || orderRequest.slot, paymentMethod: saved.paymentMethod || paymentMethod, total: Number(saved.total ?? total), demo: appConfig.useSeedData };
      setOrders(current => [order, ...current.filter(item => item.id !== order.id)]);
      setOrdersError(""); setSelectedOrder(order); setTrackingOrderId(order.id); setCart([]); setAppliedCouponCode(""); setCouponMessage(""); setPageState("tracking"); window.history.pushState({}, '', `/orders/${encodeURIComponent(order.id)}`); window.scrollTo({ top: 0, behavior: "smooth" });
      loadProducts();
    } catch (error) {
      setCheckoutError(error.message);
      loadProducts();
    }
  };
  const handleCancelDemoOrder = async order => {
    setCancellingOrder(true);
    try {
      const updated = await orderService.update(order.id, { status: "Cancelled" });
      const nextOrder = { ...order, ...updated, status: "Cancelled" };
      setOrders(current => current.map(item => item.id === order.id ? nextOrder : item));
      setSelectedOrder(nextOrder);
      setToast("Order cancelled and stock restored");
      loadProducts();
    } catch (error) {
      setToast(error.message);
    } finally {
      setCancellingOrder(false);
    }
  };
  const buyNow = product => {
    const existingQuantity = cart.find(item => String(item.id) === String(product.id))?.quantity || 0;
    if (!Number(product.quantity) || existingQuantity >= Number(product.quantity)) { setToast("This product is not available in the requested quantity"); return; }
    setCart(current => current.some(item => String(item.id) === String(product.id))
      ? current.map(item => String(item.id) === String(product.id) ? { ...item, quantity: item.quantity + 1 } : item)
      : [...current, { id: product.id, quantity: 1 }]);
    setCheckoutError("");
    setCheckoutForm(current => ({
      ...current,
      name: current.name || customerProfile?.name || "",
      address: current.address || address.replace(/^Home · /, ""),
      date: current.date || new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    }));
    setQuickProduct(null); setPage("checkout"); window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const slides = [
    { kicker: "FRESH PICKS · UP TO 25% OFF", title: "Everything your home needs, delivered fresh!", text: "Farm-picked produce, dairy, and pantry staples with everyday MRP discounts.", action: "Shop Now", tone: "mint", icon: "🥑" },
    { kicker: "PANTRY MEGA SAVER", title: "Stock up on staples at wholesale-style value.", text: "Compare MRP savings on rice, atta, oils, and family packs in every aisle.", action: "Explore Pantry", tone: "peach", icon: "🥫" },
    { kicker: "EXTRA BASKET SAVINGS", title: "Save 10% with SAVE10 or ₹50 off ₹500+.", text: "Apply SAVE10 or FRESH50 at checkout. Delivery is free above ₹499.", action: "Claim Offer", tone: "lilac", icon: "🎁" },
  ];
  const showShop = () => { setPage("shop"); setActiveCategory("All groceries"); setQuery(""); setPriceFilter("any"); setSort("featured"); setCatalogPage(1); };

  const saveNewAddress = event => {
    event.preventDefault();
    const trimmed = newAddressInput.trim();
    if (!trimmed) return;
    setSavedAddresses(current => current.includes(trimmed) ? current : [...current, trimmed]);
    setAddress(trimmed);
    setNewAddressInput("");
    setAddingAddress(false);
    setAddressOpen(false);
    setToast("Delivery area updated");
  };

  return (
    <div className="storefront">
      <div className="store-promo-strip"><span><Truck size={14}/> Free delivery on orders above ₹499 · Codes: SAVE10 &amp; FRESH50</span><div className="promo-strip-right"><button onClick={() => setToast('Customer support: help@supermart.example')}>Help</button><button onClick={() => setPage('orders')}>Track order</button><span>English⌄</span></div></div>
      <header className="store-header">
        <button className="store-mobile-menu" aria-label="Open categories" onClick={() => setMobileMenuOpen(open => !open)}><Menu size={20}/></button>
        <button className="store-logo" onClick={showShop}><span className="store-logo-mark"><Leaf size={20}/></span><span>Super<span>Mart</span><small>GOOD THINGS, EVERY DAY</small></span></button>
        <div className="address-wrap" ref={addressWrapRef}>
          <button className="delivery-address" onClick={() => setAddressOpen(open => !open)}><MapPin size={17}/><span><small>DELIVERING TO</small><strong>{address}</strong></span><ChevronDown size={15}/></button>
          <AnimatePresence>
            {addressOpen && (
              <motion.div className="address-popover" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}>
                <strong>Deliver to a pincode</strong>
                <form className="pincode-form" onSubmit={event => { event.preventDefault(); if (!/^\d{6}$/.test(pincodeInput)) { setToast('Enter a valid 6 digit pincode'); return; } const next = `Mumbai ${pincodeInput}`; setAddress(next); setSavedAddresses(current => [next, ...current.filter(item => item !== next)]); setAddressOpen(false); setToast('Delivery location updated'); }}><label htmlFor="store-pincode">Enter pincode</label><div><input id="store-pincode" inputMode="numeric" maxLength="6" pattern="[0-9]{6}" value={pincodeInput} onChange={event => setPincodeInput(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="400001" required/><button type="submit">Check</button></div></form>
                {savedAddresses.map(value => (
                  <button key={value} type="button" onClick={() => { setAddress(value); setAddressOpen(false); setAddingAddress(false); }}>{value}</button>
                ))}
                {addingAddress ? (
                  <form className="address-add-form" onSubmit={saveNewAddress}>
                    <input value={newAddressInput} onChange={event => setNewAddressInput(event.target.value)} placeholder="e.g. Baner, Pune" aria-label="New delivery area" autoFocus required/>
                    <button type="submit">Save</button>
                  </form>
                ) : (
                  <button type="button" className="address-add-trigger" onClick={() => setAddingAddress(true)}>+ Add a new address</button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <label className="store-search">
          <Search size={18}/>
          <select className="store-search-category" aria-label="Search category" value={searchCategory} onChange={event => setSearchCategory(event.target.value)}><option value="All groceries">All</option>{[...new Set(products.map(product => product.category))].map(category => <option key={category}>{category}</option>)}</select>
          <input ref={searchInputRef} value={query} onFocus={() => setSearchFocused(true)} onBlur={() => setTimeout(() => setSearchFocused(false), 120)} onKeyDown={event => event.key === "Escape" && setSearchFocused(false)} onChange={event => { setQuery(event.target.value); setCatalogPage(1); setPage("shop"); }} placeholder="Search for rice, apples, milk, atta..." aria-label="Search groceries"/>
          <kbd>Ctrl K</kbd>
          <AnimatePresence>
            {searchFocused && (
              <motion.div className="search-suggestions" role="listbox" initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}>
                <strong>{query.trim() ? "Matching products" : "Popular in your store"}</strong>
                {searchSuggestions.length ? searchSuggestions.map(product => (
                  <button type="button" role="option" aria-selected="false" key={product.id} onMouseDown={event => event.preventDefault()} onClick={() => { setQuery(product.name); setActiveCategory("All groceries"); setCatalogPage(1); setPage("shop"); setSearchFocused(false); }}>
                    <ProductImage product={product} alt={product.name} />
                    <span>{product.name}<small>{product.brand || product.category} · {money(productPrice(product))}</small></span>
                    <ArrowRight size={14}/>
                  </button>
                )) : <p>No matching products. Try another search.</p>}
              </motion.div>
            )}
          </AnimatePresence>
        </label>
        <div className="store-header-actions">
          <div className="account-wrap" ref={accountWrapRef}>
            <button className="customer-account" title="Customer account options" aria-expanded={accountOpen} onClick={() => setAccountOpen(open => !open)}><UserRound size={18}/><span>{customerProfile?.name || "Account"}</span></button>
            <AnimatePresence>
              {accountOpen && (
                <motion.div className="account-popover" initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}>
                  <strong>{customerProfile ? `${appConfig.useSeedData ? "Demo shopper" : "Customer account"} · ${customerProfile.name}` : "Shopping as a guest"}</strong>
                  <p>{customerProfile ? customerProfile.email : appConfig.useSeedData ? "Browse as a guest; demo orders stay on this browser." : "Sign in to view your orders and account."}</p>
                  <button onClick={() => { setAccountOpen(false); setPage("orders"); }}>{appConfig.useSeedData ? "View demo orders" : "View orders"} <ArrowRight size={14}/></button>
                  {customerProfile && <button onClick={onCustomerSignOut}>{appConfig.useSeedData ? "Exit demo profile" : "Sign out"} <ArrowRight size={14}/></button>}
                  {!customerProfile && <button onClick={() => { setAccountOpen(false); onCustomerLogin(); }}>{appConfig.useSeedData ? "Customer demo sign in" : "Customer sign in"} <ArrowRight size={14}/></button>}
                  <button onClick={() => { setAccountOpen(false); onAdminLogin(); }}>Store team sign in <ArrowRight size={14}/></button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <button className="store-icon-action wishlist-shortcut" onClick={() => setPage(page === "wishlist" ? "shop" : "wishlist")} aria-label={`Wishlist, ${wishlist.length} items`}><Heart size={19}/><i>{wishlist.length}</i></button>
          <button className="store-cart-button" onClick={() => setCartOpen(true)} aria-label={`Open basket, ${itemCount} items`}><ShoppingBag size={19}/><span>Basket</span><AnimatePresence mode="popLayout" initial={false}><motion.b key={itemCount} initial={{ scale: .7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: .65, opacity: 0 }}>{itemCount}</motion.b></AnimatePresence></button>
          <button className="store-theme" aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`} onClick={onToggleTheme}>{theme === "dark" ? <Sun size={17}/> : <Moon size={17}/>}</button>
        </div>
      </header>
      <nav className={`store-category-nav ${mobileMenuOpen ? "nav-open" : ""}`} aria-label="Grocery categories"><div>{categories.map(item => <div className="category-nav-item" key={item.label}><button className={activeCategory === item.label && page === "shop" ? "selected" : ""} onClick={() => selectCategory(item.label)}><span>{item.icon}</span>{item.label}</button>{item.match.length > 1 && <div className="category-mega-menu" aria-label={`${item.label} subcategories`}>{item.match.map(subcategory => <button key={subcategory} onClick={() => selectCategory(item.label)}>{subcategory}<ArrowRight size={12}/></button>)}</div>}</div>)}</div></nav>

      <main className="store-main">
        {filterDrawerOpen && <div className="mobile-filter-overlay" role="presentation" onClick={() => setFilterDrawerOpen(false)}><section className="mobile-filter-sheet" role="dialog" aria-modal="true" aria-label="Product filters" onClick={event => event.stopPropagation()}><div className="filter-sheet-heading"><h2>Filters</h2><button onClick={() => setFilterDrawerOpen(false)} aria-label="Close filters"><X/></button></div><label>Category<select value={activeCategory} onChange={event => selectCategory(event.target.value)}>{categories.map(category => <option key={category.label}>{category.label}</option>)}</select></label><label>Maximum price: {priceFilter === 'any' ? 'Any' : `₹${priceFilter}`}<input type="range" min="50" max="1000" step="50" value={priceFilter === 'any' || priceFilter === '500+' ? 1000 : Number(priceFilter)} onChange={event => setPriceFilter(Number(event.target.value) >= 1000 ? 'any' : event.target.value)}/></label><label>Brand<select value={brandFilter} onChange={event => setBrandFilter(event.target.value)}><option value="any">All brands</option>{[...new Set(products.map(product => product.brand).filter(Boolean))].sort().map(brand => <option key={brand}>{brand}</option>)}</select></label><label className="filter-sheet-check"><input type="checkbox" checked={discountOnly} onChange={event => setDiscountOnly(event.target.checked)}/> On offer</label><label className="filter-sheet-check"><input type="checkbox" checked={inStockOnly} onChange={event => setInStockOnly(event.target.checked)}/> In stock only</label><button className="checkout-button" onClick={() => setFilterDrawerOpen(false)}>Show {filteredProducts.length} products</button></section></div>}
        {page === 'product' ? (() => {
          const product = products.find(item => String(item.id) === String(detailProductId));
          return loading ? <section className="product-detail-page"><div className="product-skeleton"><i/><b/><small/></div></section> : product ? <section className="product-detail-page"><button className="back-link" onClick={showShop}><ArrowLeft size={16}/> Back to groceries</button><div className="product-detail-grid"><div className="product-detail-image"><ProductImage product={product}/><button className={`wish-button ${wishlist.some(id => String(id) === String(product.id)) ? 'is-wished' : ''}`} aria-label="Toggle wishlist" onClick={() => toggleWish(product.id)}><Heart/></button></div><div className="product-detail-copy"><span className="store-eyebrow">{product.brand || product.category}</span><h1>{product.name}</h1><p className="product-detail-unit">{product.unit || product.category}</p><div className="product-detail-price"><strong>{money(productPrice(product))}</strong>{productOriginalPrice(product) > productPrice(product) && <del>{money(productOriginalPrice(product))}</del>}{productDiscount(product) > 0 && <span>{productDiscount(product)}% OFF</span>}</div><p className="product-detail-stock">{Number(product.quantity) > 0 ? `${product.quantity} in stock` : 'Currently unavailable'}</p><p>{product.description || `A quality ${product.category.toLowerCase()} pick for your everyday shopping.`}</p><ul>{(product.highlights || ['Quality checked', 'Everyday value', 'Packed for freshness']).map(item => <li key={item}>{item}</li>)}</ul><div className="product-detail-actions"><button className="add-product-button" disabled={!Number(product.quantity)} onClick={() => addToCart(product)}><Plus size={17}/> Add to basket</button><button className="checkout-button" disabled={!Number(product.quantity)} onClick={() => { addToCart(product); setPage('checkout'); }}>Buy now</button></div><form className="detail-pin-check" onSubmit={event => { event.preventDefault(); setDetailPincodeNotice(/^\d{6}$/.test(detailPincode) ? `We’ll confirm delivery to ${detailPincode} during checkout.` : 'Enter a valid 6 digit pincode.'); }}>Check delivery availability<div><input inputMode="numeric" maxLength="6" value={detailPincode} onChange={event => setDetailPincode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Enter 6 digit pincode"/><button type="submit">Check</button></div>{detailPincodeNotice && <small role="status">{detailPincodeNotice}</small>}</form></div></div><ProductShelf eyebrow="YOU MAY ALSO LIKE" title="Similar products" items={products.filter(item => item.category === product.category && String(item.id) !== String(product.id)).slice(0, 8)} cart={cart} wishlist={wishlist} onAdd={addToCart} onStep={updateQuantity} onWish={toggleWish} onQuickView={openQuickView}/></section> : <section className="empty-customer-state"><h1>Product not found</h1><button className="checkout-button" onClick={showShop}>Continue shopping</button></section>;
        })() : page === 'cart' ? <section className="full-cart-page"><button className="back-link" onClick={showShop}><ArrowLeft size={16}/> Continue shopping</button><h1>Your basket <small>({itemCount} items)</small></h1>{cartItems.length ? <div className="full-cart-grid"><div className="full-cart-lines">{cartItems.map(({ product, quantity }) => <article className="full-cart-line" key={product.id}><ProductImage product={product}/><div><strong>{product.name}</strong><small>{product.unit || product.category} · {money(productPrice(product))} each</small><div className="stepper"><button aria-label="Remove one" onClick={() => updateQuantity(product, -1)}><Minus size={14}/></button><b>{quantity}</b><button aria-label="Add one" disabled={quantity >= product.quantity} onClick={() => updateQuantity(product, 1)}><Plus size={14}/></button></div></div><strong>{money(productPrice(product) * quantity)}</strong></article>)}</div><div className="full-cart-summary"><OrderSummary items={cartItems} subtotal={subtotal} discount={discount} delivery={delivery} total={total} coupon={coupon} setCoupon={setCoupon} applyCoupon={() => applyCoupon()} couponApplied={Boolean(appliedCouponCode)} appliedCouponCode={appliedCouponCode} couponMessage={couponMessage}/><button className="checkout-button" onClick={startCheckout}>Proceed to checkout <ArrowRight size={16}/></button></div></div> : <div className="empty-customer-state"><ShoppingCart/><strong>Your basket is empty</strong><button className="checkout-button" onClick={showShop}>Browse groceries</button></div>}</section> : page === "checkout" ? (
          <section className="checkout-page">
            <button className="back-link" onClick={() => setPage("shop")}><ArrowLeft size={16}/> Back to shopping</button>
            <div className="checkout-heading"><span className="store-eyebrow">A FEW DETAILS</span><h1>Let&apos;s get your groceries home.</h1><p>{appConfig.useSeedData ? "Checkout is a demo preview. No payment will be collected, and local preview inventory updates automatically." : "Review your delivery details and place your order with the store."}</p></div>
            <div className="checkout-grid">
              <form className="checkout-form" onSubmit={placeDemoOrder}>
                <h2>Delivery details</h2>
                <div className="checkout-fields">
                  <label>Full name<input required value={checkoutForm.name} onChange={e => setCheckoutForm({ ...checkoutForm, name: e.target.value })} placeholder="Your name"/></label>
                  <label>Mobile number<input required pattern="[0-9+() -]{8,16}" value={checkoutForm.phone} onChange={e => setCheckoutForm({ ...checkoutForm, phone: e.target.value })} placeholder="10 digit mobile number"/></label>
                  <label className="wide-field">Delivery address<textarea required value={checkoutForm.address} onChange={e => setCheckoutForm({ ...checkoutForm, address: e.target.value })} placeholder="Flat, street, landmark, area" rows="3"/></label>
                  <label>Delivery date<input required type="date" min={new Date().toISOString().slice(0, 10)} value={checkoutForm.date} onChange={e => setCheckoutForm({ ...checkoutForm, date: e.target.value })}/></label>
                  <label>Delivery window<select value={checkoutForm.slot} onChange={e => setCheckoutForm({ ...checkoutForm, slot: e.target.value })}><option>9 AM – 12 PM</option><option>12 PM – 3 PM</option><option>3 PM – 6 PM</option><option>6 PM – 9 PM</option></select></label>
                </div>
                <fieldset className="demo-payment-method">
                  <legend>Payment method</legend>
                  <label><input type="radio" name="payment-method" value="cash_on_delivery" checked={paymentMethod === "cash_on_delivery"} onChange={() => setPaymentMethod("cash_on_delivery")}/> {appConfig.useSeedData ? "Cash on delivery (demo)" : "Cash on delivery"}</label>
                  <small>{appConfig.useSeedData ? "Online payments are not active in demo mode. No payment or cash collection will be arranged." : "Cash is payable to the delivery partner when your order arrives."}</small>
                </fieldset>
                {checkoutError && <p className="checkout-error" role="alert">{checkoutError}</p>}
                <button className="place-demo-order" type="submit" disabled={!cartItems.length}>{appConfig.useSeedData ? "Place demo order" : "Place order"} · {money(total)}</button>
                <small className="checkout-disclaimer">{appConfig.useSeedData ? "Demo only · no payment processed · updates local browser stock" : "Payment is cash on delivery. Your store manages fulfilment and inventory."}</small>
              </form>
              <OrderSummary items={cartItems} subtotal={subtotal} discount={discount} delivery={delivery} total={total} coupon={coupon} setCoupon={setCoupon} applyCoupon={() => applyCoupon()} couponApplied={Boolean(appliedCouponCode)} appliedCouponCode={appliedCouponCode} couponMessage={couponMessage}/>
            </div>
          </section>
        ) : page === "tracking" && activeTrackingOrder ? (
          <Tracking order={activeTrackingOrder} onShop={showShop} onCancelOrder={handleCancelDemoOrder} cancelling={cancellingOrder}/>
        ) : page === 'tracking' && !customerProfile ? (
          <section className="customer-panel history-panel"><h1>Sign in to track this order</h1><p className="subtle-copy">Order tracking is available to the account that placed it.</p><button className="checkout-button" onClick={onCustomerLogin}>Sign in with Google <ArrowRight size={16}/></button></section>
        ) : page === 'tracking' && ordersLoading ? (
          <section className="customer-panel history-panel" role="status">Loading your order…</section>
        ) : page === 'tracking' ? (
          <section className="customer-panel history-panel"><h1>We couldn’t find that order</h1><button className="checkout-button" onClick={() => setPage('orders')}>View my orders</button></section>
        ) : page === "orders" && !appConfig.useSeedData && !customerProfile ? (
          <section className="customer-panel history-panel">
            <button className="back-link" onClick={showShop}><ArrowLeft size={16}/> Continue shopping</button>
            <span className="store-eyebrow">CUSTOMER ACCOUNT</span>
            <h1>Sign in to view your orders</h1>
            <p className="subtle-copy">Your order history is linked to your customer account.</p>
            <button className="checkout-button" onClick={onCustomerLogin}>Customer sign in <ArrowRight size={16}/></button>
          </section>
        ) : page === "orders" ? (
          <section className="customer-panel history-panel">
            <button className="back-link" onClick={showShop}><ArrowLeft size={16}/> Continue shopping</button>
            <span className="store-eyebrow">YOUR SUPERMART</span>
            <h1>{appConfig.useSeedData ? "Recent demo orders" : "Your orders"}</h1>
            <p className="subtle-copy">{appConfig.useSeedData ? "Orders made in this browser are stored locally for preview." : "Orders from your store account."}</p>
            {ordersError && <div className="store-error" role="alert">{ordersError} <button onClick={() => { setOrdersError(""); setOrdersLoaded(false); setOrdersRevision(value => value + 1); }}>Retry</button></div>}
            {ordersLoading ? <div className="store-error" role="status">Loading orders…</div> : orders.length ? orders.map(order => (
              <button className="order-history-row" key={order.id} onClick={() => { setSelectedOrder(order); setTrackingOrderId(order.id); setPageState("tracking"); window.history.pushState({}, '', `/orders/${encodeURIComponent(order.id)}`); }}>
                <span><strong>{order.id}</strong><small>{new Date(order.date).toLocaleDateString("en-IN")} · {order.items?.length || 0} items</small></span>
                <span className={`order-state ${order.status === "Cancelled" ? "cancelled" : ""}`}>{order.status}</span>
                <b>{money(order.total)}</b>
                <ArrowRight size={17}/>
              </button>
            )) : <div className="empty-customer-state"><ShoppingBag/><strong>No orders yet</strong><button onClick={showShop}>Explore groceries</button></div>}
          </section>
        ) : (
          <>
            <section className={`store-hero ${slides[heroSlide].tone}`} aria-label="Featured offer" onTouchStart={event => { heroTouchStart.current = event.touches[0].clientX; }} onTouchEnd={event => { if (heroTouchStart.current === null) return; const distance = event.changedTouches[0].clientX - heroTouchStart.current; if (Math.abs(distance) > 45) setHeroSlide(index => (index + (distance < 0 ? 1 : slides.length - 1)) % slides.length); heroTouchStart.current = null; }}>
              <AnimatePresence mode="wait">
                <motion.div className="hero-slide-copy" key={heroSlide} initial={{ opacity: 0, x: reduceMotion ? 0 : 15 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: reduceMotion ? 0 : -10 }} transition={{ duration: .35 }}>
                  <span className="store-eyebrow"><i/> {slides[heroSlide].kicker}</span>
                  <h1>{slides[heroSlide].title}</h1>
                  <p>{slides[heroSlide].text}</p>
                  <button className="hero-shop-button" onClick={() => heroSlide === 1 ? selectCategory("Rice, Atta & Dal") : heroSlide === 2 ? (() => { applyCoupon("SAVE10"); setCartOpen(true); })() : selectCategory("Fruits & Vegetables")}>{slides[heroSlide].action}<ArrowRight size={17}/></button>
                </motion.div>
              </AnimatePresence>
              <motion.div className="hero-illustration" key={`art-${heroSlide}`} initial={{ opacity: 0, scale: .92 }} animate={{ opacity: 1, scale: 1 }}>
                <span className="hero-glow"/>
                <span className="hero-emoji">{slides[heroSlide].icon}</span>
                <motion.span className="floating-grocery floating-one" animate={reduceMotion ? {} : { y: [0, -6, 0] }} transition={{ duration: 3.6, repeat: Infinity }}>🥑 <small>Picked fresh</small></motion.span>
                <motion.span className="floating-grocery floating-two" animate={reduceMotion ? {} : { y: [0, 5, 0] }} transition={{ duration: 4.2, repeat: Infinity }}>✨ <small>Up to 25% off</small></motion.span>
              </motion.div>
              <div className="hero-controls">
                <button aria-label="Previous promotion" onClick={() => setHeroSlide(value => (value + 2) % 3)}><ArrowLeft size={16}/></button>
                {slides.map((slide, index) => <button key={slide.kicker} className={index === heroSlide ? "active" : ""} aria-label={`Show promotion ${index + 1}`} onClick={() => setHeroSlide(index)}/>)}
                <button aria-label="Next promotion" onClick={() => setHeroSlide(value => (value + 1) % 3)}><ArrowRight size={16}/></button>
              </div>
            </section>

            <section className="store-benefits">
              <div><Truck/><span><strong>Easy delivery</strong><small>Free over ₹499</small></span></div>
              <div><Leaf/><span><strong>Fresh picks</strong><small>Quality for every day</small></span></div>
              <div><BadgePercent/><span><strong>Smart savings</strong><small>SAVE10 &amp; FRESH50</small></span></div>
              <div><Clock3/><span><strong>Plan your drop</strong><small>Pick a delivery window</small></span></div>
            </section>

            <div className="store-content-grid">
              <aside className="store-side-rail">
                <section className="category-tiles">
                  <div className="store-section-heading"><div><span className="store-eyebrow">SHOP BY AISLE</span><h2>Popular categories</h2></div></div>
                  {categories.slice(1, 8).map(item => <button key={item.label} className={activeCategory === item.label && page === "shop" ? "active" : ""} onClick={() => selectCategory(item.label)}><span>{item.icon}</span><b>{item.label}</b><ArrowRight size={14}/></button>)}
                </section>
                <section className="side-offer">
                  <span><BadgePercent size={16}/> TODAY&apos;S EXTRA</span>
                  <strong>Save 10% on your basket</strong>
                  <p>Use demo coupon <b>SAVE10</b> or <b>FRESH50</b> at checkout.</p>
                  <button onClick={() => { applyCoupon("SAVE10"); setCartOpen(true); }}>Add SAVE10 <ArrowRight size={14}/></button>
                </section>
                <button className="admin-entry-link" onClick={onAdminLogin}>Store team? <b>Open inventory dashboard <ArrowRight size={14}/></b></button>
                <button className="orders-link" onClick={() => setPage("orders")}>Your demo orders <ArrowRight size={14}/></button>
              </aside>

              <div className="store-main-column">
                <section className="store-deal-strip">
                  <div className="deal-icon"><BadgePercent size={21}/></div>
                  <div>
                    <span className="store-eyebrow">A LITTLE EXTRA IN EVERY AISLE</span>
                    <strong>Use SAVE10 for 10% off or FRESH50 for ₹50 off orders ₹500+</strong>
                    <small>Delivery is free when your basket reaches ₹499.</small>
                    {promotionCountdown !== null && <small className="promotion-countdown">Offer ends in {String(Math.floor(promotionCountdown / 3600)).padStart(2, "0")}:{String(Math.floor((promotionCountdown % 3600) / 60)).padStart(2, "0")}:{String(promotionCountdown % 60).padStart(2, "0")}</small>}
                  </div>
                  <button onClick={() => { applyCoupon("SAVE10"); setCartOpen(true); }}>Explore offer <ArrowRight size={15}/></button>
                </section>

                {showCuratedShelves && !loading && (
                  <ProductShelf
                    eyebrow="LIMITED-TIME MARKDOWNS"
                    title="Today's Best Deals"
                    subtitle="Biggest percentage savings off MRP right now"
                    items={bestDeals}
                    cart={cart}
                    wishlist={wishlist}
                    onAdd={addToCart}
                    onStep={updateQuantity}
                    onWish={toggleWish}
                    onQuickView={openQuickView}
                    onViewAll={() => { setSort("discount"); setCatalogPage(1); document.getElementById("shop-products")?.scrollIntoView({ behavior: "smooth" }); }}
                  />
                )}

                <section className="store-products-section" id="shop-products">
                  <nav className="store-breadcrumb" aria-label="Breadcrumb"><button onClick={showShop}>Home</button><span>›</span><span>{activeCategory === 'All groceries' ? 'All products' : activeCategory}</span>{query && <><span>›</span><span>Search: {query}</span></>}</nav>
                  <div className="store-section-heading">
                    <div>
                      <span className="store-eyebrow">{page === "wishlist" ? "SAVED FOR LATER" : activeCategory === "All groceries" ? "GOOD THINGS FOR YOUR HOME" : "FRESH FROM THIS AISLE"}</span>
                      <h2>{page === "wishlist" ? "Your wishlist" : activeCategory === "All groceries" ? "Explore All Groceries" : activeCategory}</h2>
                    </div>
                    <div className="catalog-result-count">{filteredProducts.length} products</div><div className="product-heading-tools">
                      <button className="mobile-filter-trigger" onClick={() => setFilterDrawerOpen(true)}><SlidersHorizontal size={14}/> Filters</button>
                      <label><SlidersHorizontal size={14}/><select aria-label="Sort products" value={sort} onChange={event => { setSort(event.target.value); setCatalogPage(1); }}><option value="featured">Featured</option><option value="discount">Biggest discount</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="name">Name</option>{hasPopularity && <option value="popular">Most popular</option>}{hasRatings && <option value="rating">Top rated</option>}</select></label>
                      <label className="price-filter-control"><span>Price</span><select aria-label="Filter by price" value={priceFilter} onChange={event => { setPriceFilter(event.target.value); setCatalogPage(1); }}><option value="any">Any price</option><option value="50">Up to ₹50</option><option value="100">Up to ₹100</option><option value="250">Up to ₹250</option><option value="500">Up to ₹500</option><option value="500+">₹500+</option></select></label>
                      <label className="catalog-toggle"><input type="checkbox" checked={discountOnly} onChange={event => setDiscountOnly(event.target.checked)}/> Deals</label><label className="catalog-toggle"><input type="checkbox" checked={inStockOnly} onChange={event => setInStockOnly(event.target.checked)}/> In stock</label>
                      <label className="price-filter-control"><span>Brand</span><select aria-label="Filter by brand" value={brandFilter} onChange={event => setBrandFilter(event.target.value)}><option value="any">All brands</option>{[...new Set(products.map(product => product.brand).filter(Boolean))].sort().map(brand => <option key={brand}>{brand}</option>)}</select></label>
                      <button className="catalog-view-toggle" aria-label={listView ? 'Show product grid' : 'Show product list'} onClick={() => setListView(value => !value)}>{listView ? 'Grid' : 'List'}</button>
                      <button className="view-all-products" onClick={showShop}>View all <ArrowRight size={15}/></button>
                    </div>
                  </div>
                  {loadError && <div className="store-error" role="alert">{loadError} <button onClick={loadProducts}>Retry</button></div>}
                  {loading ? (
                    <div className="store-product-grid">{Array.from({ length: 8 }, (_, index) => <div className="product-skeleton" key={index}><i/><b/><small/></div>)}</div>
                  ) : filteredProducts.length ? (
                    <>
                      <motion.div layout className={`store-product-grid ${listView ? 'catalog-list-view' : ''}`}>
                        {pageProducts.map((product, index) => (
                          <StoreProductCard key={product.id} product={product} index={index} quantity={cart.find(item => String(item.id) === String(product.id))?.quantity || 0} wished={wishlist.some(id => String(id) === String(product.id))} onAdd={addToCart} onStep={updateQuantity} onWish={toggleWish} onQuickView={openProductPage}/>
                        ))}
                      </motion.div>
                      {catalogPageCount > 1 && (
                        <nav className="catalog-pagination" aria-label="Product pages">
                          <button type="button" onClick={() => setCatalogPage(visibleCatalogPage - 1)} disabled={visibleCatalogPage === 1} aria-label="Previous page"><ArrowLeft size={15}/></button>
                          <span>Page {visibleCatalogPage} of {catalogPageCount}</span>
                          <button type="button" onClick={() => setCatalogPage(visibleCatalogPage + 1)} disabled={visibleCatalogPage === catalogPageCount} aria-label="Next page"><ArrowRight size={15}/></button>
                        </nav>
                      )}
                    </>
                  ) : (
                    <div className="empty-customer-state">
                      <ShoppingBag/>
                      <strong>{page === "wishlist" ? "Your wishlist is waiting" : "No matching groceries"}</strong>
                      <p>{page === "wishlist" ? "Tap the heart on a product to save it here." : "Try another category, price filter, or search term."}</p>
                      <button onClick={showShop}>Browse all groceries</button>
                    </div>
                  )}
                </section>

                {showCuratedShelves && !loading && (
                  <>
                    {[
                      { title: 'Fresh Fruits & Vegetables', names: ['Fruits', 'Vegetables'] },
                      { title: 'Daily Staples', names: ['Grocery'] },
                      { title: 'Dairy & Breakfast', names: ['Dairy', 'Bakery'] },
                      { title: 'Snacks & Beverages', names: ['Snacks', 'Beverages'] },
                    ].map(shelf => <ProductShelf key={shelf.title} eyebrow="SHOP THE AISLE" title={shelf.title} items={products.filter(product => shelf.names.includes(product.category)).slice(0, 8)} cart={cart} wishlist={wishlist} onAdd={addToCart} onStep={updateQuantity} onWish={toggleWish} onQuickView={openQuickView} onViewAll={() => { const target = categories.find(item => item.match.some(name => shelf.names.includes(name))); if (target) selectCategory(target.label); }}/>) }
                    <ProductShelf
                      eyebrow="MOST ORDERED"
                      title="Best Sellers"
                      subtitle="Household staples shoppers reorder every week"
                      items={bestSellers}
                      cart={cart}
                      wishlist={wishlist}
                      onAdd={addToCart}
                      onStep={updateQuantity}
                      onWish={toggleWish}
                      onQuickView={openQuickView}
                      onViewAll={() => { setSort("popular"); setCatalogPage(1); document.getElementById("shop-products")?.scrollIntoView({ behavior: "smooth" }); }}
                    />

                    <ProductShelf
                      eyebrow="POPULAR RIGHT NOW"
                      title="Trending Products"
                      badgeIcon={<Flame size={12} />}
                      items={trendingProducts}
                      cart={cart}
                      wishlist={wishlist}
                      onAdd={addToCart}
                      onStep={updateQuantity}
                      onWish={toggleWish}
                      onQuickView={openQuickView}
                    />

                    <ProductShelf
                      eyebrow="PICKED FOR YOUR HOME"
                      title="Recommended for You"
                      badgeIcon={<Sparkles size={12} />}
                      items={recommendedProducts}
                      cart={cart}
                      wishlist={wishlist}
                      onAdd={addToCart}
                      onStep={updateQuantity}
                      onWish={toggleWish}
                      onQuickView={openQuickView}
                    />

                    <ProductShelf
                      eyebrow="NEW ON THE SHELVES"
                      title="Recently Added"
                      items={recentlyAddedProducts}
                      cart={cart}
                      wishlist={wishlist}
                      onAdd={addToCart}
                      onStep={updateQuantity}
                      onWish={toggleWish}
                      onQuickView={openQuickView}
                    />

                    {bundleItems.length >= 2 && (
                      <section className="bundle-shelf-card">
                        <div className="bundle-shelf-header">
                          <div>
                            <span className="store-eyebrow">SMART BASKET COMBO</span>
                            <h2>Frequently Bought Together</h2>
                            <p>Daily breakfast &amp; kitchen essentials ready in one tap.</p>
                          </div>
                          <div className="bundle-action-wrap">
                            <div className="bundle-price-summary">
                              <small>Bundle total ({bundleItems.length} items)</small>
                              <strong>{money(bundleItems.reduce((sum, item) => sum + productPrice(item), 0))}</strong>
                            </div>
                            <motion.button type="button" className="hero-shop-button bundle-add-btn" onClick={addBundleToCart} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>
                              Add all to basket <Plus size={15}/>
                            </motion.button>
                          </div>
                        </div>
                        <div className="bundle-items-row">
                          {bundleItems.map(item => (
                            <div key={`bundle-${item.id}`} className="bundle-mini-item" onClick={() => openQuickView(item)} role="button" tabIndex={0} onKeyDown={e => e.key === "Enter" && openQuickView(item)}>
                              <ProductImage product={item} alt={item.name} />
                              <div>
                                <small>{item.brand || item.category}</small>
                                <strong>{item.name}</strong>
                                <span>{money(productPrice(item))}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}
                  </>
                )}

                {showCuratedShelves && <section className="top-brands-strip"><div className="store-section-heading"><div><span className="store-eyebrow">FAMILIAR EVERYDAY PICKS</span><h2>Top Brands</h2></div></div><div>{[...new Set(products.map(product => product.brand).filter(Boolean))].slice(0, 10).map(brand => <button key={brand} onClick={() => { setBrandFilter(brand); document.getElementById('shop-products')?.scrollIntoView({ behavior: 'smooth' }); }}>{brand}</button>)}</div></section>}

                {page === "shop" && recentlyViewedProducts.length > 0 && (
                  <section className="recent-products-section">
                    <div className="store-section-heading"><div><span className="store-eyebrow">PICK UP WHERE YOU LEFT OFF</span><h2>Recently viewed</h2></div></div>
                    <motion.div layout className="store-product-grid shelf-grid">
                      {recentlyViewedProducts.map((product, index) => (
                        <StoreProductCard key={`recent-${product.id}`} product={product} index={index} quantity={cart.find(item => String(item.id) === String(product.id))?.quantity || 0} wished={wishlist.some(id => String(id) === String(product.id))} onAdd={addToCart} onStep={updateQuantity} onWish={toggleWish} onQuickView={openQuickView}/>
                      ))}
                    </motion.div>
                  </section>
                )}

                <section className="compact-promo-card">
                  <span className="promo-sparkle">✦</span>
                  <div><span className="store-eyebrow">MADE FOR YOUR EVERYDAY</span><h2>Fill the pantry.<br/>Keep the good stuff close.</h2><p>Browse the products your store has in stock today.</p></div>
                  <button onClick={() => selectCategory("Rice, Atta & Dal")}>Shop pantry staples <ArrowRight size={15}/></button>
                </section>
              </div>
            </div>
          </>
        )}
      </main>
      <nav className="store-mobile-bottom-nav" aria-label="Quick navigation"><button onClick={showShop}><Leaf size={18}/>Home</button><button onClick={() => { setMobileMenuOpen(value => !value); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><Menu size={18}/>Categories</button><button onClick={() => setPage('cart')}><ShoppingCart size={18}/>Cart <b>{itemCount}</b></button><button onClick={() => setAccountOpen(value => !value)}><UserRound size={18}/>Account</button></nav>
      <footer className="store-footer store-footer-expanded"><div className="footer-brand-column"><button className="store-logo" onClick={showShop}><span className="store-logo-mark"><Leaf size={18}/></span><span>Super<span>Mart</span><small>GOOD THINGS, EVERY DAY</small></span></button><p>Everyday groceries, thoughtfully brought together.</p><span className="app-download-placeholder">Get the SuperMart app · Coming soon</span></div><div><h3>About</h3><a href="/about">Our story</a><button onClick={onAdminLogin}>Store team</button></div><div><h3>Help</h3><button onClick={() => setToast('Contact help@supermart.example for support')}>Contact us</button><button onClick={() => setPage('orders')}>Track order</button></div><div><h3>Policies</h3><span>Delivery information</span><span>Returns & refunds</span><span>Privacy policy</span></div><div><h3>Categories</h3>{categories.slice(1, 5).map(category => <button key={category.label} onClick={() => selectCategory(category.label)}>{category.label}</button>)}</div><div className="footer-payments"><span>Payments accepted</span><b>UPI</b><b>Cards</b><b>Cash on delivery</b></div><small className="footer-copyright">© {new Date().getFullYear()} SuperMart · {appConfig.useSeedData ? "Local sample catalog" : "Orders are managed securely by your store"}</small></footer>

      <AnimatePresence>
        {cartOpen && (
          <>
            <motion.button className="drawer-scrim" aria-label="Close basket" onClick={() => setCartOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}/>
            <motion.aside className="basket-drawer" initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 320, damping: 34 }}>
              <div className="drawer-heading"><div><span className="store-eyebrow">YOUR EVERYDAY ESSENTIALS</span><h2>Your basket <small>({itemCount})</small></h2></div><button onClick={() => setCartOpen(false)} aria-label="Close basket"><X size={19}/></button></div>
              {cartItems.length ? (
                <>
                  <div className="drawer-items">
                    {cartItems.map(({ product, quantity }) => (
                      <div className="drawer-item" key={product.id}>
                        <ProductImage product={product} alt={product.name} />
                        <div className="drawer-item-info">
                          <strong>{product.name}</strong>
                          <small>{money(productPrice(product))} each · {product.quantity} in stock</small>
                          <div className="stepper">
                            <button onClick={() => updateQuantity(product, -1)} aria-label={`Remove one ${product.name}`}><Minus size={14}/></button>
                            <b>{quantity}</b>
                            <button onClick={() => updateQuantity(product, 1)} disabled={quantity >= product.quantity} aria-label={`Add one ${product.name}`}><Plus size={14}/></button>
                          </div>
                        </div>
                        <div className="drawer-item-right">
                          <strong>{money(productPrice(product) * quantity)}</strong>
                          <button type="button" className="drawer-remove-btn" onClick={() => updateQuantity(product, -quantity)} aria-label={`Remove ${product.name} from basket`}>Remove</button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="drawer-coupon">
                    <label htmlFor="drawer-coupon">Have a coupon?</label>
                    <div><input id="drawer-coupon" value={coupon} onChange={event => setCoupon(event.target.value)} placeholder="SAVE10 or FRESH50"/><button onClick={() => applyCoupon()}>Apply</button></div>
                    {couponMessage && <small className={appliedCouponCode ? "coupon-success" : "coupon-error"}>{couponMessage}</small>}
                  </div>
                  <OrderSummary items={cartItems} subtotal={subtotal} discount={discount} delivery={delivery} total={total} appliedCouponCode={appliedCouponCode} compact/>
                  <button className="checkout-button" onClick={startCheckout}>Continue to checkout <ArrowRight size={17}/></button>
                  <button type="button" className="continue-shopping-link" onClick={() => { setCartOpen(false); setPage('cart'); }}>View full basket</button>
                  <button type="button" className="continue-shopping-link" onClick={() => setCartOpen(false)}>Continue shopping</button>
                  <small className="demo-checkout-note">Demo checkout · no payment collected</small>
                </>
              ) : (
                <div className="empty-basket"><span><ShoppingCart size={26}/></span><strong>Your basket is looking fresh.</strong><p>Add a few favourites and they’ll show up here.</p><button onClick={() => setCartOpen(false)}>Explore groceries</button></div>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {quickProduct && (
          <>
            <motion.button className="modal-scrim" aria-label="Close quick view" onClick={() => setQuickProduct(null)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}/>
            <motion.div className="quick-view-modal" role="dialog" aria-modal="true" aria-labelledby="quick-title" initial={{ opacity: 0, scale: .96, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: .97 }}>
              <button className="quick-close" onClick={() => setQuickProduct(null)} aria-label="Close"><X size={19}/></button>
              <ProductImage product={quickProduct} alt={quickProduct.name} />
              <div className="quick-view-copy">
                <span className="store-eyebrow">{quickProduct.brand || quickProduct.category}</span>
                <h2 id="quick-title">{quickProduct.name}</h2>
                {quickProduct.unit && <small className="quick-unit">{quickProduct.unit}</small>}
                {Number(quickProduct.rating) > 0 && (
                  <div className="product-rating quick-rating">
                    <Star size={13} fill="currentColor"/><b>{Number(quickProduct.rating).toFixed(1)}</b>
                    {Number(quickProduct.reviewCount) > 0 && <small>({quickProduct.reviewCount} reviews)</small>}
                  </div>
                )}
                <p>Available from your store&apos;s current inventory. Stock levels update automatically with your basket and checkout.</p>
                <div className="quick-price">
                  <span><strong>{money(productPrice(quickProduct))}</strong>{productOriginalPrice(quickProduct) > productPrice(quickProduct) && <del>{money(productOriginalPrice(quickProduct))}</del>}</span>
                  <small>{quickProduct.quantity > 0 ? `${quickProduct.quantity} available` : "Out of stock"}</small>
                </div>
                <motion.button className="checkout-button" disabled={!quickProduct.quantity} onClick={() => { addToCart(quickProduct); setQuickProduct(null); }} whileTap={{ scale: .97 }}>Add to basket <Plus size={16}/></motion.button>
                <motion.button className="buy-now-button" disabled={!quickProduct.quantity} onClick={() => buyNow(quickProduct)} whileTap={{ scale: .97 }}>Buy now <ArrowRight size={16}/></motion.button>
                <button className="view-product-details" onClick={() => { setQuickProduct(null); openProductPage(quickProduct); }}>View product details</button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
      <AnimatePresence>{toast && <motion.div className="store-toast" role="status" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}><Check size={16}/>{toast}</motion.div>}</AnimatePresence>
    </div>
  );
}

function OrderSummary({ items, subtotal, discount, delivery, total, coupon, setCoupon, applyCoupon, couponApplied, appliedCouponCode, couponMessage, compact = false }) {
  return (
    <section className={`order-summary ${compact ? "compact-summary" : ""}`}>
      <h2>Order summary</h2>
      {!compact && <div className="summary-lines">{items.map(item => <div key={item.product.id}><span>{item.product.name} × {item.quantity}</span><b>{money(productPrice(item.product) * item.quantity)}</b></div>)}</div>}
      {!compact && (
        <div className="checkout-coupon">
          <label htmlFor="checkout-coupon">Demo coupon</label>
          <div><input id="checkout-coupon" value={coupon} onChange={event => setCoupon(event.target.value)} placeholder="SAVE10 or FRESH50"/><button type="button" onClick={applyCoupon}>Apply</button></div>
          {couponMessage && <small className={couponApplied ? "coupon-success" : "coupon-error"}>{couponMessage}</small>}
        </div>
      )}
      <div className="summary-totals">
        <div><span>Subtotal</span><b>{money(subtotal)}</b></div>
        {discount > 0 && <div className="discount-line"><span>Demo discount{appliedCouponCode ? ` (${appliedCouponCode})` : ""}</span><b>−{money(discount)}</b></div>}
        <div><span>Delivery</span><b>{delivery ? money(delivery) : <em>FREE</em>}</b></div>
        <div className="summary-grand-total"><strong>Total</strong><strong>{money(total)}</strong></div>
        <small>{subtotal >= 499 ? "Your order qualifies for free delivery." : `Add ${money(499 - subtotal)} for free delivery.`}</small>
      </div>
    </section>
  );
}
