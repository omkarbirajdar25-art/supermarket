
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowDownRight, ArrowLeftRight, ArrowRight, ArrowUpRight, Baby, Bell, CalendarDays, ChartNoAxesColumnIncreasing, ChevronDown, Clock3, Coffee, Eye, EyeOff, LayoutDashboard, Leaf, Menu, Milk, Moon, Package, Plus, Search, Settings as SettingsIcon, ShieldCheck, ShoppingBasket, Sparkles, Sprout, Sun, Tag, TrendingUp, Truck, UserRound, UsersRound, Wallet, X } from "lucide-react";
import { appConfig } from "./config/appConfig";
import { signIn, signOut } from "./services/authService";
import { productService } from "./services/productService";
import { supplierService } from "./services/supplierService";
import Storefront from "./components/Storefront.jsx";
import "./App.css";

const InventoryAnalytics = lazy(() => import("./components/InventoryAnalytics.jsx"));

const menuItems = [
  { name: "Dashboard", icon: "dashboard" },
  { name: "Products", icon: "products" },
  { name: "Stock Management", icon: "stock" },
  { name: "Suppliers", icon: "suppliers" },
  { name: "Reports", icon: "reports" },
  { name: "Settings", icon: "settings" }
];

function Icon({ name, size = 18 }) {
  const iconMap = {
    dashboard: LayoutDashboard, products: Package, stock: ArrowLeftRight,
    suppliers: UsersRound, reports: ChartNoAxesColumnIncreasing, settings: SettingsIcon,
    search: Search, plus: Plus, arrow: ArrowRight, leaf: Leaf, shield: ShieldCheck,
    clock: Clock3, close: X, sun: Sun, moon: Moon, bell: Bell,
    calendar: CalendarDays, chevron: ChevronDown, eye: Eye, eyeOff: EyeOff,
    user: UserRound, trend: TrendingUp, up: ArrowUpRight, down: ArrowDownRight,
    box: Package, arrows: ArrowLeftRight, users: UsersRound, chart: ChartNoAxesColumnIncreasing
  };
  const IconComponent = iconMap[name] || LayoutDashboard;
  return <IconComponent aria-hidden="true" size={size} strokeWidth={1.8}/>;
}

function AnimatedValue({ value, currency = false }) {
  const reduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches ? value : 0);
  useEffect(() => {
    if (reduceMotion) {
      const frame = requestAnimationFrame(() => setDisplay(value));
      return () => cancelAnimationFrame(frame);
    }
    const duration = 650;
    const start = performance.now();
    let frame;
    const tick = now => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(value * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduceMotion]);
  return <>{currency ? "₹" : ""}{display.toLocaleString("en-IN")}</>;
}

const pageVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.18 } }
};
const APP_BASE_PATH = import.meta.env.BASE_URL.replace(/\/$/, "");
const publicPath = path => `${APP_BASE_PATH}${path}` || "/";
const staggerVariants = { hidden: {}, visible: { transition: { staggerChildren: 0.07 } } };
const itemVariants = { hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0, transition: { duration: 0.38 } } };

function ThemeToggle({ theme, onToggle }) {
  return <motion.button className="theme-toggle" type="button" aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`} title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`} onClick={onToggle} whileHover={{ scale: 1.07 }} whileTap={{ scale: 0.93 }}><AnimatePresence mode="wait" initial={false}><motion.span key={theme} initial={{ opacity: 0, rotate: -60, scale: 0.7 }} animate={{ opacity: 1, rotate: 0, scale: 1 }} exit={{ opacity: 0, rotate: 60, scale: 0.7 }} transition={{ duration: 0.18 }}><Icon name={theme === "dark" ? "sun" : "moon"}/></motion.span></AnimatePresence></motion.button>;
}

function Reveal({ children, className = "", delay = 0, id }) {
  const reduceMotion = useReducedMotion();
  return <motion.div id={id} className={className} variants={itemVariants} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.16 }} transition={{ delay, duration: reduceMotion ? 0 : 0.38 }}>{children}</motion.div>;
}

function routeForPath(pathname) {
  const requestedPath = pathname.split("?")[0];
  const path = APP_BASE_PATH && requestedPath.startsWith(APP_BASE_PATH)
    ? requestedPath.slice(APP_BASE_PATH.length) || "/"
    : requestedPath;
  if (path === "/" || path === "/about") return "landing";
  if (path === "/shop") return "store";
  if (path === "/login") return "login";
  if (path === "/dashboard") return "dashboard";
  return "not-found";
}

function App() {
  const [screen, setScreen] = useState(() => routeForPath(window.location.pathname) === "dashboard" ? "login" : routeForPath(window.location.pathname));
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || localStorage.getItem("supermart.theme") || "light");
  const [authenticated, setAuthenticated] = useState(false);
  const [loginRole, setLoginRole] = useState(() => new URLSearchParams(window.location.search).get("role") === "customer" ? "customer" : "admin");
  const [customerMode, setCustomerMode] = useState("login");
  const [customerName, setCustomerName] = useState("");
  const [customerConfirmPassword, setCustomerConfirmPassword] = useState("");
  const [demoCustomer, setDemoCustomer] = useState(null);
  const [email, setEmail] = useState(() => localStorage.getItem("supermart.rememberedEmail") || "");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [products, setProducts] = useState([]);
  const [landingProducts, setLandingProducts] = useState([]);
  const [productsLoaded, setProductsLoaded] = useState(false);
  const [productsRevision, setProductsRevision] = useState(0);
  const [productsError, setProductsError] = useState("");
  const [suppliers, setSuppliers] = useState([]);
  const [suppliersLoaded, setSuppliersLoaded] = useState(false);
  const [suppliersError, setSuppliersError] = useState("");
  const [suppliersRevision, setSuppliersRevision] = useState(0);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [activePage, setActivePage] = useState("Dashboard");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All Categories");
  const [stockFilter, setStockFilter] = useState("All Stock Status");
  const [showModal, setShowModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [collapsedSidebar, setCollapsedSidebar] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => Boolean(localStorage.getItem("supermart.rememberedEmail")));
  const [stockProductId, setStockProductId] = useState("");
  const [stockQuantity, setStockQuantity] = useState("");
  const [stockDate, setStockDate] = useState(() => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10));
  const [stockDirection, setStockDirection] = useState("in");
  const [stockError, setStockError] = useState("");
  const [stockSaving, setStockSaving] = useState(false);
  const [stockActivity, setStockActivity] = useState([]);
  const [supplierSearch, setSupplierSearch] = useState("");
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [supplierEditingId, setSupplierEditingId] = useState(null);
  const [supplierSaving, setSupplierSaving] = useState(false);
  const [supplierFormError, setSupplierFormError] = useState("");
  const [supplierDeleteTarget, setSupplierDeleteTarget] = useState(null);
  const [supplierForm, setSupplierForm] = useState({ name: "", category: "", contact: "", email: "", phone: "", status: "Active" });
  const [landingMenuOpen, setLandingMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [stockHistorySearch, setStockHistorySearch] = useState("");
  const [stockFromDate, setStockFromDate] = useState("");
  const [stockToDate, setStockToDate] = useState("");
  const [sortBy, setSortBy] = useState("name");
  const [form, setForm] = useState({
    name: "",
    category: "Grocery",
    price: "",
    quantity: ""
  });

  const categories = [
    "Grocery",
    "Dairy",
    "Bakery",
    "Fruits",
    "Personal Care",
    "Snacks"
  ];

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("supermart.theme", theme);
  }, [theme]);

  function toggleTheme() {
    setTheme(current => current === "dark" ? "light" : "dark");
  }

  function navigate(path) {
    if (path === "/dashboard") {
      setProductsLoaded(false);
      setProductsError("");
    }
    window.history.pushState({}, "", publicPath(path));
    if (path.startsWith("/login")) setLoginRole(new URLSearchParams(path.split("?")[1] || "").get("role") === "customer" ? "customer" : "admin");
    setScreen(routeForPath(path));
  }

  useEffect(() => {
    function handlePopState() {
      const route = routeForPath(window.location.pathname);
      setLoginRole(new URLSearchParams(window.location.search).get("role") === "customer" ? "customer" : "admin");
      if (route === "dashboard" && !authenticated) {
        window.history.replaceState({}, "", publicPath("/login"));
        setScreen("login");
      } else {
        if (route === "dashboard") {
          setProductsLoaded(false);
          setProductsError("");
        }
        setScreen(route);
      }
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [authenticated]);

  useEffect(() => {
    if (routeForPath(window.location.pathname) === "dashboard" && !authenticated) {
      window.history.replaceState({}, "", publicPath("/login"));
    }
  }, [authenticated]);

  useEffect(() => {
    if (!showModal && !deleteTarget && !supplierModalOpen && !supplierDeleteTarget) return undefined;
    function closeOnEscape(event) {
      if (event.key === "Escape") { setShowModal(false); setDeleteTarget(null); setSupplierModalOpen(false); setSupplierDeleteTarget(null); }
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [showModal, deleteTarget, supplierModalOpen, supplierDeleteTarget]);

  useEffect(() => {
    if (screen !== "dashboard" || !authenticated) return;
    let active = true;
    productService.list()
      .then(records => {
        if (!Array.isArray(records)) throw new Error("The products API must return a list of products.");
        if (active) {
          setProducts(records);
          setProductsLoaded(true);
        }
      })
      .catch(error => {
        if (!active) return;
        if (error.status === 401) {
          setAuthenticated(false);
          navigate("/login");
          setLoginError("Your session has expired. Please sign in again.");
        } else {
          setProductsError(error.message);
        }
      });
    return () => { active = false; };
  }, [screen, authenticated, productsRevision]);

  useEffect(() => {
    if (screen !== "landing") return undefined;
    let active = true;
    productService.list().then(records => {
      if (active && Array.isArray(records)) setLandingProducts(records);
    }).catch(() => {
      if (active) setLandingProducts([]);
    });
    return () => { active = false; };
  }, [screen]);

  useEffect(() => {
    if (screen !== "dashboard" || !authenticated || activePage !== "Suppliers" || suppliersLoaded) return;
    let active = true;
    supplierService.list()
      .then(records => {
        if (!Array.isArray(records)) throw new Error("The suppliers API must return a list of suppliers.");
        if (active) {
          setSuppliers(records);
          setSuppliersLoaded(true);
        }
      })
      .catch(error => {
        if (!active) return;
        if (error.status === 401) {
          setAuthenticated(false);
          navigate("/login");
          setLoginError("Your session has expired. Please sign in again.");
        } else {
          setSuppliersError(error.message);
        }
      });
    return () => { active = false; };
  }, [screen, authenticated, activePage, suppliersLoaded, suppliersRevision]);

  const totalStock = products.reduce(
    (sum, product) => sum + product.quantity, 0
  );

  const lowStock = products.filter(
    product => product.quantity > 0 && product.quantity <= 10
  ).length;

  const inventoryValue = products.reduce(
    (sum, product) => sum + product.price * product.quantity, 0
  );

  const filteredProducts = useMemo(() => {
    const filtered = products.filter(product => {
      const matchesSearch =
        product.name.toLowerCase().includes(search.toLowerCase()) ||
        String(product.id).includes(search);

      const matchesCategory =
        category === "All Categories" ||
        product.category === category;

      const matchesStock =
        stockFilter === "All Stock Status" ||
        (stockFilter === "In Stock" && product.quantity > 10) ||
        (stockFilter === "Low Stock" &&
          product.quantity > 0 && product.quantity <= 10) ||
        (stockFilter === "Out of Stock" && product.quantity === 0);

      const matchesStockPage = activePage !== "Stock Management" || product.quantity <= 10;
      return matchesSearch && matchesCategory && matchesStock && matchesStockPage;
    });
    return filtered.sort((a, b) => {
      if (sortBy === "price-low") return a.price - b.price;
      if (sortBy === "price-high") return b.price - a.price;
      if (sortBy === "quantity-low") return a.quantity - b.quantity;
      if (sortBy === "quantity-high") return b.quantity - a.quantity;
      return String(a.name).localeCompare(String(b.name));
    });
  }, [products, search, category, stockFilter, activePage, sortBy]);

  const filteredStockActivity = stockActivity.filter(item => {
    const queryMatches = `${item.name} ${item.direction}`.toLowerCase().includes(stockHistorySearch.toLowerCase());
    return queryMatches && (!stockFromDate || item.dateValue >= stockFromDate) && (!stockToDate || item.dateValue <= stockToDate);
  });

  const categorySummary = useMemo(() => {
    const totals = new Map();
    products.forEach(product => {
      const current = totals.get(product.category) || { count: 0, units: 0, value: 0 };
      current.count += 1;
      current.units += product.quantity;
      current.value += product.price * product.quantity;
      totals.set(product.category, current);
    });
    return [...totals.entries()].map(([name, totalsForCategory]) => ({ name, ...totalsForCategory }));
  }, [products]);

  function openAddModal() {
    setFormError("");
    setEditingId(null);
    setForm({
      name: "",
      category: "Grocery",
      price: "",
      quantity: ""
    });
    setShowModal(true);
  }

  function openEditModal(product) {
    setFormError("");
    setEditingId(product.id);
    setForm({
      name: product.name,
      category: product.category,
      price: String(product.price),
      quantity: String(product.quantity)
    });
    setShowModal(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");

    const productData = {
      name: form.name.trim(),
      category: form.category,
      price: Number(form.price),
      quantity: Number(form.quantity)
    };

    if (
      !productData.name ||
      !Number.isFinite(productData.price) ||
      !Number.isFinite(productData.quantity) ||
      productData.price <= 0 ||
      productData.quantity < 0
    ) {
      setFormError("Enter a product name, a price greater than zero, and a quantity of zero or more.");
      return;
    }

    setSaving(true);
    setProductsError("");
    try {
      const saved = editingId !== null
        ? await productService.update(editingId, productData)
        : await productService.create(productData);
      setProducts(previous => editingId !== null
        ? previous.map(product => product.id === editingId ? saved : product)
        : [...previous, saved]);
      setShowModal(false);
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSaving(false);
    }
  }

  function deleteProduct(id) {
    setDeleteTarget(products.find(product => product.id === id) || null);
  }

  async function confirmDeleteProduct() {
    if (!deleteTarget) return;
    setProductsError("");
    try {
      await productService.remove(deleteTarget.id);
      setProducts(previous => previous.filter(product => product.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (error) {
      setProductsError(error.message);
    }
  }

  function openSupplierModal(supplier = null) {
    setSupplierFormError("");
    setSupplierEditingId(supplier?.id ?? null);
    setSupplierForm(supplier ? {
      name: supplier.name || "", category: supplier.category || "", contact: supplier.contact || "",
      email: supplier.email || "", phone: supplier.phone || "", status: supplier.status || "Active"
    } : { name: "", category: "", contact: "", email: "", phone: "", status: "Active" });
    setSupplierModalOpen(true);
  }

  async function handleSupplierSubmit(event) {
    event.preventDefault();
    setSupplierFormError("");
    setSupplierSaving(true);
    const supplierData = Object.fromEntries(Object.entries(supplierForm).map(([key, value]) => [key, value.trim()]));
    try {
      const saved = supplierEditingId !== null
        ? await supplierService.update(supplierEditingId, supplierData)
        : await supplierService.create(supplierData);
      setSuppliers(current => supplierEditingId !== null
        ? current.map(item => item.id === supplierEditingId ? saved : item)
        : [...current, saved]);
      setSupplierModalOpen(false);
    } catch (error) {
      setSupplierFormError(error.message);
    } finally {
      setSupplierSaving(false);
    }
  }

  async function confirmDeleteSupplier() {
    if (!supplierDeleteTarget) return;
    try {
      await supplierService.remove(supplierDeleteTarget.id);
      setSuppliers(current => current.filter(item => item.id !== supplierDeleteTarget.id));
      setSupplierDeleteTarget(null);
    } catch (error) {
      setSuppliersError(error.message);
      setSupplierDeleteTarget(null);
    }
  }

  function getStatus(quantity) {
    if (quantity === 0) return "Out of Stock";
    if (quantity <= 10) return "Low Stock";
    return "In Stock";
  }

  function handleNavigation(page) {
    setActivePage(page);
    setMobileMenu(false);
  }

  async function handleLogin(event) {
    event.preventDefault();
    setLoginError("");
    if (loginRole === "customer") {
      if (password.length < 8) {
        setLoginError("Use at least 8 characters for this demo password.");
        return;
      }
      if (customerMode === "register" && password !== customerConfirmPassword) {
        setLoginError("Your passwords do not match.");
        return;
      }
      if (customerMode === "register" && !customerName.trim()) {
        setLoginError("Enter your name to continue.");
        return;
      }
      setLoginLoading(true);
      setDemoCustomer({ name: customerName.trim() || email.trim().split("@")[0], email: email.trim() });
      window.setTimeout(() => {
        setLoginLoading(false);
        setPassword("");
        setCustomerConfirmPassword("");
        navigate("/shop");
      }, 250);
      return;
    }
    setLoginLoading(true);
    try {
      await signIn(email, password);
      setDemoCustomer(null);
      if (rememberMe) localStorage.setItem("supermart.rememberedEmail", email.trim());
      else localStorage.removeItem("supermart.rememberedEmail");
      setAuthenticated(true);
      navigate("/dashboard");
    } catch (error) {
      setLoginError(error.message);
    } finally {
      setLoginLoading(false);
    }
  }

  function handleSignOut() {
    signOut();
    setAuthenticated(false);
    navigate("/");
  }

  async function handleStockAdjustment(event) {
    event.preventDefault();
    setStockError("");
    const product = products.find(item => String(item.id) === stockProductId);
    const quantity = Number(stockQuantity);
    if (!product || !Number.isInteger(quantity) || quantity <= 0) {
      setStockError("Choose a product and enter a whole number greater than zero.");
      return;
    }
    if (stockDirection === "out" && quantity > product.quantity) {
      setStockError("There isn’t enough stock for that adjustment.");
      return;
    }
    setStockSaving(true);
    try {
      const updated = await productService.update(product.id, {
        name: product.name,
        category: product.category,
        price: product.price,
        quantity: product.quantity + (stockDirection === "in" ? quantity : -quantity)
      });
      setProducts(current => current.map(item => item.id === product.id ? updated : item));
      setStockActivity(current => [{
        id: `${Date.now()}-${product.id}`,
        name: product.name,
        direction: stockDirection,
        quantity,
        dateValue: stockDate,
        date: new Date(`${stockDate}T${new Date().toTimeString().slice(0, 8)}`).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
      }, ...current].slice(0, 8));
      setStockQuantity("");
    } catch (error) {
      setStockError(error.message);
    } finally {
      setStockSaving(false);
    }
  }

  function exportReport() {
    const rows = [["Category", "Products", "Units in stock", "Inventory value"], ...categorySummary.map(item => [item.name, item.count, item.units, item.value])];
    const csv = rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "supermart-inventory-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  if (screen === "landing") {
    const landingCategories = [
      { label: "Fruits & Vegetables", icon: Sprout, tone: "mint" },
      { label: "Dairy & Bakery", icon: Milk, tone: "cream" },
      { label: "Rice, Atta & Dal", icon: ShoppingBasket, tone: "peach" },
      { label: "Snacks & Beverages", icon: Coffee, tone: "lilac" },
      { label: "Personal care", icon: Sparkles, tone: "blue" },
      { label: "Baby Care", icon: Baby, tone: "pink" },
    ];
    const featuredLandingProducts = landingProducts.filter(product => Number(product.quantity) > 0).slice(0, 4);
    return (
      <AnimatePresence mode="wait" initial={false}><motion.div key="landing" className="landing-page grocery-landing-page" variants={pageVariants} initial="hidden" animate="visible" exit="exit">
        <header className="landing-nav">
          <a className="landing-brand" href="#home"><span className="brand-mark"><Leaf size={18}/></span> SuperMart</a>
          <nav className={landingMenuOpen ? "landing-menu-open" : ""} aria-label="Main navigation" onClick={() => setLandingMenuOpen(false)}><a href="#home">Home</a><a href="#categories">Categories</a><a href="#popular">In your store</a><a href="#about">About us</a></nav>
          <button className="landing-menu-toggle" aria-label="Toggle menu" aria-expanded={landingMenuOpen} onClick={() => setLandingMenuOpen(value => !value)}>{landingMenuOpen ? "Close" : "Menu"}</button>
          <div className="landing-nav-actions"><ThemeToggle theme={theme} onToggle={toggleTheme}/><motion.button className="landing-login" onClick={() => navigate("/login?role=customer")} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>Sign in <ArrowRight size={15}/></motion.button></div>
        </header>
        <main id="home">
          <section className="landing-hero grocery-landing-hero">
            <div className="hero-copy">
              <span className="eyebrow"><span className="eyebrow-dot"/> YOUR NEIGHBOURHOOD GROCERY STORE</span>
              <h1>Everything You Need,<br/><span>Delivered Fresh.</span></h1>
              <p className="hero-description">Everyday groceries, pantry staples and little favourites, all in one place. Browse what's in stock and build a basket that fits your home.</p>
              <div className="hero-actions"><motion.button className="primary-cta" onClick={() => navigate("/login?role=customer")} whileHover={{ y: -3 }} whileTap={{ scale: .97 }}>Start shopping <ArrowRight size={17}/></motion.button><a className="secondary-cta" href="#categories">Explore categories <ArrowRight size={15}/></a></div>
              <div className="hero-note"><span className="note-check">&#10003;</span> See availability from your store</div>
            </div>
            <div className="hero-art grocery-hero-art" aria-label="Fresh groceries arranged in a basket">
              <div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-sticker sticker-top">FRESH<br/>FINDS</div>
              <div className="art-plant plant-left">&#10033;</div><div className="art-plant plant-right">&#10047;</div>
              <div className="produce-card"><span>GOOD THINGS</span><strong>For your<br/>every day.</strong><div className="produce-bars"><i/><i/><i/><i/><i/><i/><i/></div></div>
              <div className="grocery-basket"><div className="basket-produce"><span className="produce apple">&#9679;</span><span className="produce orange">&#9679;</span><span className="produce pear">&#9679;</span><span className="produce leafy">&#10047;</span><span className="produce carrot">&#9673;</span><span className="produce bread">&#9632;</span></div><div className="basket-lines"><i/><i/><i/><i/><i/><i/></div><div className="basket-base"/></div>
              <div className="art-caption"><span className="caption-line"/> A little good in every basket</div>
              <motion.div className="hero-floating-card hero-stock-card" animate={{ y: [0, -7, 0] }} transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}><span className="floating-card-icon"><Truck size={16}/></span><div><small>SHOP YOUR WAY</small><strong>Build your basket</strong></div><span className="floating-status">Ready</span></motion.div>
              <motion.div className="hero-floating-card hero-supplier-card" animate={{ y: [0, 6, 0] }} transition={{ duration: 5.1, repeat: Infinity, ease: "easeInOut" }}><span className="floating-card-icon gold"><Tag size={16}/></span><div><small>EVERYDAY VALUE</small><strong>Offers in one place</strong></div></motion.div>
            </div>
          </section>
          <section className="landing-benefit-row" aria-label="Shopping benefits"><div><span><Sprout size={18}/></span><p><strong>Fresh finds</strong><small>Browse what's in stock</small></p></div><div><span><Wallet size={18}/></span><p><strong>Everyday value</strong><small>Clear prices and totals</small></p></div><div><span><Truck size={18}/></span><p><strong>Convenient shopping</strong><small>Plan your basket with ease</small></p></div><div><span><ShieldCheck size={18}/></span><p><strong>Clear checkout</strong><small>Demo checkout is labelled</small></p></div></section>
          <Reveal className="landing-category-section" id="categories"><div className="landing-section-heading"><div><span className="section-eyebrow">FIND YOUR EVERYDAY FAVOURITES</span><h2>Shop by category</h2></div><button className="landing-text-link" onClick={() => navigate("/shop")}>View all groceries <ArrowRight size={15}/></button></div><div className="landing-category-grid">{landingCategories.map(({ label, icon: CategoryIcon, tone }) => <motion.button key={label} className={"landing-category-card " + tone} onClick={() => navigate("/shop?category=" + encodeURIComponent(label))} whileHover={{ y: -4 }} whileTap={{ scale: .98 }}><span><CategoryIcon size={23}/></span><strong>{label}</strong><small>Explore aisle <ArrowRight size={13}/></small></motion.button>)}</div></Reveal>
          <Reveal className="landing-offer-card"><span className="landing-offer-icon"><Tag size={21}/></span><div><span className="section-eyebrow">A LITTLE EXTRA FOR YOUR BASKET</span><h2>Save 10% with SAVE10</h2><p>This demo coupon is for the local shopping preview. No payment or real order is processed.</p></div><motion.button className="primary-cta" onClick={() => navigate("/login?role=customer")} whileHover={{ y: -2 }} whileTap={{ scale: .97 }}>Explore the offer <ArrowRight size={16}/></motion.button></Reveal>
          <Reveal className="landing-popular-section" id="popular"><div className="landing-section-heading"><div><span className="section-eyebrow">FROM YOUR LIVE CATALOGUE</span><h2>Available in your store</h2><p>Prices and stock shown here come from the connected product inventory.</p></div><button className="landing-text-link" onClick={() => navigate("/shop")}>Shop all <ArrowRight size={15}/></button></div>{featuredLandingProducts.length ? <div className="landing-product-grid">{featuredLandingProducts.map((product, index) => { const ProductIcon = [Sprout, Milk, ShoppingBasket, Coffee][index % 4]; return <motion.article className="landing-product-card" key={product.id} variants={itemVariants} initial="hidden" whileInView="visible" viewport={{ once: true }} transition={{ delay: index * .06 }}><span className={"landing-product-icon product-tone-" + (index % 4)}><ProductIcon size={24}/></span><span className="landing-stock"><i/> {product.quantity} in stock</span><small>{product.category}</small><strong>{product.name}</strong><span className="landing-product-price">&#8377;{Number(product.price).toLocaleString("en-IN")}</span></motion.article>; })}</div> : <div className="landing-catalogue-note"><ShoppingBasket size={19}/><span>Open the store to browse today's catalogue and availability.</span><button onClick={() => navigate("/shop")}>Open store <ArrowRight size={14}/></button></div>}</Reveal>
          <Reveal className="landing-about-panel" id="about"><div><span className="section-eyebrow">ABOUT SUPERMART</span><h2>Your local store,<br/>a little easier to shop.</h2></div><p>SuperMart brings your store catalogue and inventory into one clear experience. Check product availability, build a basket, and review the total before you continue.</p><div className="landing-demo-note"><ShieldCheck size={17}/><span>Customer sign-in and checkout are a frontend demo until connected to a customer account and payment service.</span></div></Reveal>
          <footer id="contact" className="landing-footer"><a className="landing-brand" href="#home"><span className="brand-mark"><Leaf size={17}/></span> SuperMart</a><span>Everyday groceries, thoughtfully brought together.</span><div className="landing-footer-links"><a href="#about">About us</a><a href={publicPath("/login")}>Contact store team</a><a href="#privacy">Privacy</a></div><small id="privacy">Preview privacy: basket, wishlist and demo orders stay in this browser. Do not enter sensitive details. No payment is processed. &#169; {new Date().getFullYear()} SuperMart</small></footer>
        </main>
      </motion.div></AnimatePresence>
    );
  }

  if (screen === "store") {
    return <Storefront theme={theme} onToggleTheme={toggleTheme} customerProfile={demoCustomer} onCustomerSignOut={() => { setDemoCustomer(null); navigate("/"); }} onAdminLogin={() => navigate("/login")} />;
  }

  if (screen === "login") {
    const isCustomer = loginRole === "customer";
    return (
      <AnimatePresence mode="wait" initial={false}><motion.main key="login" className="login-page" variants={pageVariants} initial="hidden" animate="visible" exit="exit">
        <section className="login-aside"><button className="login-back" onClick={() => navigate("/")}>&larr; <span>Back to home</span></button><a className="landing-brand" href={publicPath("/")}><span className="brand-mark"><Leaf size={18}/></span> SuperMart</a><ThemeToggle theme={theme} onToggle={toggleTheme}/><div className="login-aside-copy"><span className="eyebrow"><span className="eyebrow-dot"/> {isCustomer ? "EVERYDAY GROCERY SHOPPING" : "STORE MANAGEMENT"}</span><h1>{isCustomer ? <>Good things<br/>are <span>close by.</span></> : <>Good to see<br/>you <span>again.</span></>}</h1><p>{isCustomer ? "Sign in to explore your local store catalogue." : "Sign in to pick up where your store left off."}</p></div><div className="aside-bottom">{isCustomer ? "Fresh finds for the everyday." : "A clearer day starts with a clearer view."}</div></section>
        <section className="login-main"><div className="login-card">
          <div className="login-role-switch" role="group" aria-label="Choose sign-in type"><button type="button" className={!isCustomer ? "selected" : ""} onClick={() => { setLoginRole("admin"); setPassword(""); setCustomerConfirmPassword(""); setLoginError(""); }}>Store team</button><button type="button" className={isCustomer ? "selected" : ""} onClick={() => { setLoginRole("customer"); setPassword(""); setLoginError(""); }}>Customer</button></div>
          <span className="login-kicker">{isCustomer ? "SHOPPER PREVIEW" : "WELCOME BACK"}</span><h2>{isCustomer ? customerMode === "register" ? "Create a demo profile" : "Welcome to your store" : "Sign in to SuperMart"}</h2><p className="login-intro">{isCustomer ? "Customer accounts are not connected yet. Continue in local demo mode." : "Use your store team account to continue."}</p>
          <form onSubmit={handleLogin} className="login-form">
            {isCustomer && customerMode === "register" && <><label htmlFor="customer-name">Your name</label><input id="customer-name" autoComplete="name" value={customerName} onChange={event => setCustomerName(event.target.value)} placeholder="Name for this demo" required/></>}
            <label htmlFor="login-email">{isCustomer ? "Email address" : "Email address"}</label><input id="login-email" type="email" autoComplete="username" placeholder="you@example.com" value={email} onChange={event => setEmail(event.target.value)} required />
            <label htmlFor="login-password">Password</label><div className="password-field"><input id="login-password" type={showPassword ? "text" : "password"} autoComplete={customerMode === "register" && isCustomer ? "new-password" : "current-password"} minLength={isCustomer ? 8 : undefined} placeholder={isCustomer ? "Demo only - do not use a real password" : "Enter your password"} value={password} onChange={event => setPassword(event.target.value)} required /><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"}><Icon name={showPassword ? "eyeOff" : "eye"}/></button></div>
            {isCustomer && customerMode === "register" && <><label htmlFor="customer-confirm-password">Confirm password</label><input id="customer-confirm-password" type={showPassword ? "text" : "password"} autoComplete="new-password" minLength="8" value={customerConfirmPassword} onChange={event => setCustomerConfirmPassword(event.target.value)} required/></>}
            {!isCustomer && <div className="login-options"><label><input type="checkbox" checked={rememberMe} onChange={event => setRememberMe(event.target.checked)}/> Remember me</label><button type="button" onClick={() => setLoginError("Password resets are handled by your store administrator. Please contact them for help.")}>Forgot password?</button></div>}
            {loginError && <p className="login-error" role="alert">{loginError}</p>}
            <button className="login-submit" type="submit" disabled={loginLoading}>{loginLoading ? <><span className="button-spinner"/> Continuing...</> : isCustomer ? customerMode === "register" ? <>Create demo profile <ArrowRight size={16}/></> : <>Continue to shop <ArrowRight size={16}/></> : <>Sign in <ArrowRight size={16}/></>}</button>
          </form>
          {isCustomer ? <><div className="demo-credentials customer-demo-note"><span className="demo-label">LOCAL DEMO ONLY</span><p>No customer account or password is created or sent to a server. Use a throwaway password; this preview session resets when refreshed.</p></div><button className="login-mode-toggle" type="button" onClick={() => { setCustomerMode(customerMode === "register" ? "login" : "register"); setCustomerConfirmPassword(""); setLoginError(""); }}>{customerMode === "register" ? "Already browsing? Continue as a demo shopper" : "New shopper? Create a demo profile"}</button></> : <>{appConfig.useSeedData ? <div className="demo-credentials"><span className="demo-label">LOCAL ADMIN DEMO LOGIN</span><p><span>Email</span><code>admin@supermart.com</code></p><p><span>Password</span><code>Admin@123</code></p></div> : <p className="backend-login-note">Sign in using an account configured by your backend.</p>}<button className="login-mode-toggle" type="button" onClick={() => navigate("/login?role=customer")}>Shopping instead? Open customer preview</button></>}
          <button className="login-home-link" onClick={() => navigate("/")}>&larr; Back to welcome page</button>
        </div><div className="login-copyright">SUPERMART INVENTORY <span>&middot;</span> SIMPLE TOOLS FOR YOUR STORE</div></section>
      </motion.main></AnimatePresence>
    );
  }

  if (screen === "not-found") {
    return <AnimatePresence mode="wait" initial={false}><motion.main key="not-found" className="not-found-page" variants={pageVariants} initial="hidden" animate="visible" exit="exit"><div className="not-found-card"><span className="not-found-code">404</span><span className="eyebrow"><span className="eyebrow-dot" /> WRONG AISLE?</span><h1>This page isn’t on our shelves.</h1><p>The address may be mistyped, or the page may have moved. Let’s get you back to the store.</p><div className="not-found-actions"><button className="primary-cta" onClick={() => navigate("/")}>Go to homepage <span aria-hidden="true">→</span></button><button className="secondary-cta" onClick={() => window.history.back()}>Go back <span aria-hidden="true">←</span></button></div></div></motion.main></AnimatePresence>;
  }

  return (
    <AnimatePresence mode="wait" initial={false}><motion.div key="dashboard" className={`app-layout ${collapsedSidebar ? "sidebar-collapsed" : ""}`} variants={pageVariants} initial="hidden" animate="visible" exit="exit">

      {/* SIDEBAR */}
      <motion.aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`} animate={{ width: collapsedSidebar && window.innerWidth > 760 ? 84 : 260 }} transition={{ type: "spring", stiffness: 250, damping: 28 }}>
        <div className="brand">
          <span className="brand-icon"><Icon name="leaf" size={21}/></span>
          <span>SuperMart</span>
          <button className="collapse-toggle" onClick={() => setCollapsedSidebar(value => !value)} aria-label={collapsedSidebar ? "Expand sidebar" : "Collapse sidebar"}>‹</button>
        </div>

        <p className="menu-heading">MAIN MENU</p>

        <nav className="navigation">
          {menuItems.map(item => (
            <motion.button
              key={item.name}
              aria-current={activePage === item.name ? "page" : undefined}
              className={`nav-item ${
                activePage === item.name ? "active" : ""
              }`}
              onClick={() => handleNavigation(item.name)}
              whileHover={{ x: 3 }}
              whileTap={{ scale: 0.98 }}
            >
              <span className="nav-icon"><Icon name={item.icon}/></span>
              <span className="nav-label">{item.name}</span>
              {activePage === item.name && <motion.span className="active-indicator" layoutId="active-navigation-indicator" transition={{ type: "spring", stiffness: 340, damping: 28 }}/>}
            </motion.button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <strong>Inventory System</strong>
          <span>Version 3.0</span>
        </div>
      </motion.aside>

      {/* MAIN CONTENT */}
      <main className="main-content">

        {/* TOP HEADER */}
        <header className="top-header">
          <div className="header-left">
            <button className="menu-toggle" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle navigation"><Menu size={19}/></button>

            <div>
              <h1>{activePage}</h1>
              <p>{activePage === "Dashboard" ? "Here’s what’s happening in your store today." : `Manage your store’s ${activePage.toLowerCase()} in one place.`}</p>
            </div>
          </div>
          <div className="top-header-tools">
            <label className="global-search"><Icon name="search"/><input aria-label="Search products" placeholder="Search inventory..." value={search} onChange={event => setSearch(event.target.value)}/></label>
            <span className="current-date"><Icon name="calendar" size={15}/>{new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short" }).format(new Date())}</span>
            <ThemeToggle theme={theme} onToggle={toggleTheme}/>
            <div className="notification-wrap"><motion.button className="icon-button notification-button" type="button" aria-label={`${products.filter(product => product.quantity <= 10).length} stock alerts`} aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen(value => !value)} whileTap={{ scale: 0.92 }}><Icon name="bell"/>{products.some(product => product.quantity <= 10) && <span className="notification-badge">{products.filter(product => product.quantity <= 10).length}</span>}</motion.button><AnimatePresence>{notificationsOpen && <motion.div className="notification-panel" initial={{ opacity: 0, y: -7, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -5 }}><strong>Inventory alerts</strong>{products.filter(product => product.quantity <= 10).slice(0, 5).map(product => <div className="notification-item" key={product.id}><span className="notification-dot"/><span>{product.name}<small>{product.quantity === 0 ? "Out of stock" : `${product.quantity} units remaining`}</small></span></div>)}{!products.some(product => product.quantity <= 10) && <p className="notification-clear">No low stock alerts right now.</p>}</motion.div>}</AnimatePresence></div>
            <div className="profile-wrap"><motion.button className="admin-profile" type="button" aria-expanded={profileOpen} onClick={() => setProfileOpen(value => !value)} whileTap={{ scale: 0.97 }}><span className="profile-avatar"><Icon name="user" size={17}/></span><span className="profile-name">Admin</span><Icon name="chevron" size={14}/></motion.button><AnimatePresence>{profileOpen && <motion.div className="profile-menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}><strong>Store administrator</strong><button onClick={handleSignOut}>Sign out <Icon name="arrow" size={14}/></button></motion.div>}</AnimatePresence></div>
          </div>
        </header>

        {screen === "dashboard" && authenticated && !productsLoaded && !productsError && <div className="data-notice" role="status"><span className="loading-dot" /> Loading products…</div>}
        {productsError && <div className="data-error" role="alert"><span>{productsError}</span><button onClick={() => { setProductsLoaded(false); setProductsError(""); setProductsRevision(value => value + 1); }}>Retry</button></div>}

        <AnimatePresence mode="wait" initial={false}><motion.div key={activePage} className="dashboard-page" variants={pageVariants} initial="hidden" animate="visible" exit="exit">
        {activePage === "Dashboard" || activePage === "Products" || activePage === "Stock Management" ? (
          <>
            {/* STATISTICS CARDS */}
            <motion.section className="stats-grid" variants={staggerVariants} initial="hidden" animate="visible">

              <motion.div className="stat-card" variants={itemVariants} whileHover={{ y: -4 }}>
                <div className="stat-top">
                  <span className="stat-icon purple"><Icon name="box"/></span>
                  <span className="stat-label">Total Products</span>
                </div>
                <h2><AnimatedValue value={products.length}/></h2>
                <p>Products registered</p>
              </motion.div>

              <motion.div className="stat-card" variants={itemVariants} whileHover={{ y: -4 }}>
                <div className="stat-top">
                  <span className="stat-icon blue"><Icon name="arrows"/></span>
                  <span className="stat-label">Total Stock Units</span>
                </div>
                <h2><AnimatedValue value={totalStock}/></h2>
                <p>Available quantity</p>
              </motion.div>

              <motion.div className="stat-card" variants={itemVariants} whileHover={{ y: -4 }}>
                <div className="stat-top">
                  <span className="stat-icon orange">!</span>
                  <span className="stat-label">Low Stock Items</span>
                </div>
                <h2><AnimatedValue value={lowStock}/></h2>
                <p>Needs restocking</p>
              </motion.div>

              <motion.div className="stat-card" variants={itemVariants} whileHover={{ y: -4 }}>
                <div className="stat-top">
                  <span className="stat-icon green">₹</span>
                  <span className="stat-label">Inventory Value</span>
                </div>
                <h2>
                  <AnimatedValue value={inventoryValue} currency/>
                </h2>
                <p>Based on purchase price</p>
              </motion.div>

            </motion.section>

            {activePage === "Dashboard" && <section className="overview-grid">
              <article className="overview-card category-overview">
                <div className="overview-heading"><div><span className="section-eyebrow">INVENTORY MIX</span><h2>Stock by category</h2></div><span className="overview-tag">{categorySummary.length} categories</span></div>
                {categorySummary.length ? <div className="category-bars">{categorySummary.map((item, index) => {
                  const percent = totalStock ? Math.round(item.units / totalStock * 100) : 0;
                  return <div className="category-bar-row" key={item.name}><div className="category-label"><span>{item.name}</span><strong>{item.units.toLocaleString("en-IN")} units</strong></div><div className="category-track"><i style={{ width: `${percent}%`, animationDelay: `${index * 70}ms` }}/></div></div>;
                })}</div> : <div className="report-empty">Add products to see your inventory mix.</div>}
              </article>
              <article className="overview-card attention-card"><div className="overview-heading"><div><span className="section-eyebrow">NEEDS ATTENTION</span><h2>Restock soon</h2></div><span className="attention-count">{lowStock}</span></div><div className="attention-list">{products.filter(product => product.quantity <= 10).slice(0, 4).map(product => <div className="attention-row" key={product.id}><span className="attention-dot"/><span>{product.name}</span><strong>{product.quantity} left</strong></div>)}{lowStock === 0 && <div className="attention-empty"><Icon name="shield" size={21}/> Everything is looking well stocked.</div>}</div><button className="text-link" onClick={() => handleNavigation("Stock Management")}>Review stock <Icon name="arrow" size={15}/></button></article>
            </section>}

            {activePage === "Dashboard" && <Suspense fallback={<div className="analytics-loading">Preparing analytics…</div>}><InventoryAnalytics categorySummary={categorySummary} movements={stockActivity}/></Suspense>}

            {activePage === "Stock Management" && <section className="stock-workspace">
              <article className="stock-adjust-card"><div className="section-header"><div><span className="section-eyebrow">INVENTORY CONTROL</span><h2>Record a stock movement</h2><p>Apply incoming deliveries or outgoing stock to a product.</p></div></div><div className="stock-tabs"><button className={stockDirection === "in" ? "selected" : ""} onClick={() => setStockDirection("in")} type="button">Stock in</button><button className={stockDirection === "out" ? "selected" : ""} onClick={() => setStockDirection("out")} type="button">Stock out</button></div><form className="stock-form" onSubmit={handleStockAdjustment}><label htmlFor="stock-product">Product</label><select id="stock-product" value={stockProductId} onChange={event => setStockProductId(event.target.value)} required><option value="">Choose a product</option>{products.map(product => <option key={product.id} value={product.id}>{product.name} · {product.quantity} in stock</option>)}</select><label htmlFor="stock-quantity">Quantity</label><input id="stock-quantity" type="number" min="1" step="1" value={stockQuantity} onChange={event => setStockQuantity(event.target.value)} placeholder="Enter units" required/><label htmlFor="stock-date">Transaction date</label><input id="stock-date" type="date" value={stockDate} onChange={event => setStockDate(event.target.value)} required/><p className="stock-hint">{stockDirection === "in" ? "Incoming items will be added to current stock." : "Outgoing items will be deducted from current stock."}</p>{stockError && <p className="login-error" role="alert">{stockError}</p>}<button className="save-button" type="submit" disabled={stockSaving}>{stockSaving ? "Saving movement…" : stockDirection === "in" ? "Record stock in" : "Record stock out"}</button></form></article>
              <article className="stock-history-card"><div className="overview-heading"><div><span className="section-eyebrow">RECENT ACTIVITY</span><h2>Stock movements</h2></div><span className="overview-tag">This session</span></div><div className="stock-history-filters"><label className="supplier-search"><Icon name="search"/><input aria-label="Search stock movements" placeholder="Search by product" value={stockHistorySearch} onChange={event => setStockHistorySearch(event.target.value)}/></label><label><span>From</span><input aria-label="Filter from date" type="date" value={stockFromDate} onChange={event => setStockFromDate(event.target.value)}/></label><label><span>To</span><input aria-label="Filter to date" type="date" value={stockToDate} onChange={event => setStockToDate(event.target.value)}/></label></div>{filteredStockActivity.length ? <div className="movement-list">{filteredStockActivity.map(item => <div className="movement-row" key={item.id}><span className={`movement-icon ${item.direction}`}><Icon name="arrows" size={17}/></span><div><strong>{item.name}</strong><span>{item.date}</span></div><b className={item.direction}>{item.direction === "in" ? "+" : "−"}{item.quantity}</b></div>)}</div> : <div className="movement-empty"><span className="empty-icon"><Icon name="clock" size={22}/></span><strong>{stockActivity.length ? "No matching movements" : "No movements yet"}</strong><span>{stockActivity.length ? "Adjust the search or date range." : "Stock adjustments recorded in this session will appear here."}</span></div>}</article>
            </section>}

            {/* PRODUCT SECTION */}
            <section className="product-section">

              <div className="section-header">
                <div>
                  <h2>{activePage === "Stock Management" ? "Stock Management" : "Product Management"}</h2>
                  <p>{activePage === "Stock Management" ? "Review items that need restocking" : "Manage your supermarket products"}</p>
                </div>

                {activePage !== "Stock Management" && <button className="add-button" onClick={openAddModal}>
                  <span>＋</span> Add Product
                </button>}
              </div>

              {/* SEARCH AND FILTER */}
              <div className="filter-row">

                <div className="search-box">
                  <span>⌕</span>
                  <input
                    type="text"
                    aria-label="Search products by name or ID"
                    placeholder="Search products..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                </div>

                <select
                  aria-label="Filter products by category"
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                >
                  <option>All Categories</option>
                  {categories.map(item => (
                    <option key={item}>{item}</option>
                  ))}
                </select>

                <select
                  aria-label="Filter products by stock status"
                  value={stockFilter}
                  onChange={e => setStockFilter(e.target.value)}
                >
                  <option>All Stock Status</option>
                  <option>In Stock</option>
                  <option>Low Stock</option>
                  <option>Out of Stock</option>
                </select>
                <select aria-label="Sort products" value={sortBy} onChange={event => setSortBy(event.target.value)}>
                  <option value="name">Sort: Name</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="quantity-low">Quantity: low to high</option><option value="quantity-high">Quantity: high to low</option>
                </select>

              </div>

              {/* PRODUCT TABLE */}
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Product ID</th>
                      <th>Product Name</th>
                      <th>Category</th>
                      <th>Price</th>
                      <th>Quantity</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {!productsLoaded && !productsError ? (
                      <tr><td colSpan="7" className="empty-message">Loading products…</td></tr>
                    ) : filteredProducts.length > 0 ? (
                      filteredProducts.map(product => (
                        <tr key={product.id}>
                          <td className="product-id">#{product.id}</td>
                          <td className="product-name">
                            {product.name}
                          </td>
                          <td>{product.category}</td>
                          <td>
                            ₹{product.price.toFixed(2)}
                          </td>
                          <td>{product.quantity}</td>
                          <td>
                            <span className={`status ${
                              getStatus(product.quantity)
                                .toLowerCase()
                                .replaceAll(" ", "-")
                            }`}>
                              {getStatus(product.quantity)}
                            </span>
                          </td>
                          <td>
                            <div className="action-buttons">
                              <button
                                className="edit-button"
                                onClick={() => openEditModal(product)}
                              >
                                Edit
                              </button>

                              <button
                                className="delete-button"
                                onClick={() => deleteProduct(product.id)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="7" className="empty-message">
                          {products.length === 0 ? "No products yet. Add your first product to get started." : activePage === "Stock Management" && stockFilter === "All Stock Status" ? "No items currently need restocking." : "No products match these filters."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="table-footer">
                Showing {filteredProducts.length} of {products.length} products
              </div>

            </section>
          </>
        ) : activePage === "Suppliers" ? (
          <section className="product-section">
            <div className="section-header"><div><h2>Suppliers</h2><p>Keep track of the partners who keep your shelves stocked.</p></div><div className="supplier-heading-actions"><span className="supplier-count">{suppliers.length} suppliers</span>{appConfig.useSeedData && <motion.button className="add-button" onClick={() => openSupplierModal()} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}><Icon name="plus" size={15}/> Add supplier</motion.button>}</div></div>
            <div className="supplier-search"><Icon name="search"/><input aria-label="Search suppliers" placeholder="Search suppliers by name or category" value={supplierSearch} onChange={event => setSupplierSearch(event.target.value)}/></div>
            {suppliersError && <div className="data-error" role="alert"><span>{suppliersError}</span><button onClick={() => { setSuppliersError(""); setSuppliersRevision(value => value + 1); }}>Retry</button></div>}
            {!suppliersLoaded && !suppliersError ? <div className="data-notice" role="status"><span className="loading-dot" /> Loading suppliers…</div> : suppliers.filter(supplier => `${supplier.name} ${supplier.category} ${supplier.contact}`.toLowerCase().includes(supplierSearch.toLowerCase())).length === 0 ? <div className="report-empty">No suppliers match your search.</div> : <motion.div className="supplier-grid" variants={staggerVariants} initial="hidden" animate="visible">{suppliers.filter(supplier => `${supplier.name} ${supplier.category} ${supplier.contact}`.toLowerCase().includes(supplierSearch.toLowerCase())).map(supplier => <motion.article className="supplier-card" variants={itemVariants} whileHover={{ y: -4 }} key={supplier.id}><div className="supplier-card-top"><span className="supplier-avatar">{supplier.name.slice(0, 1)}</span><span className="supplier-status">{supplier.status || "Active"}</span></div><h3>{supplier.name}</h3><p className="supplier-category">{supplier.category}</p><div className="supplier-detail"><span>CONTACT</span><strong>{supplier.contact}</strong></div><a href={`mailto:${supplier.email}`}>{supplier.email}</a><a href={`tel:${supplier.phone.replaceAll(" ", "")}`}>{supplier.phone}</a>{appConfig.useSeedData && <div className="supplier-actions"><button className="edit-button" onClick={() => openSupplierModal(supplier)}>Edit</button><button className="delete-button" onClick={() => setSupplierDeleteTarget(supplier)}>Delete</button></div>}</motion.article>)}</motion.div>}
          </section>
        ) : activePage === "Reports" ? (
          <section className="product-section reports-section">
            <div className="section-header"><div><h2>Inventory Reports</h2><p>A quick breakdown of your current product mix and stock value.</p></div><button className="export-button" onClick={exportReport}>Export CSV <Icon name="arrow" size={15}/></button></div>
            {!productsLoaded && !productsError ? <div className="data-notice" role="status"><span className="loading-dot" /> Preparing report…</div> : products.length === 0 ? <div className="report-empty">There’s no inventory data to report yet. Add products to see a breakdown.</div> : <><div className="report-summary"><div><span>PRODUCTS</span><strong>{products.length}</strong></div><div><span>STOCK UNITS</span><strong>{totalStock.toLocaleString("en-IN")}</strong></div><div><span>LOW STOCK</span><strong>{lowStock}</strong></div><div><span>INVENTORY VALUE</span><strong>₹{inventoryValue.toLocaleString("en-IN")}</strong></div></div><div className="report-chart"><div className="overview-heading"><div><span className="section-eyebrow">INVENTORY VALUE</span><h2>Value by category</h2></div></div><div className="report-bars">{categorySummary.map(item => {const maxValue = Math.max(...categorySummary.map(categoryItem => categoryItem.value), 1); return <div className="report-bar-column" key={item.name}><strong>₹{item.value.toLocaleString("en-IN")}</strong><i style={{height: `${Math.max(8, item.value / maxValue * 100)}%`}}/><span>{item.name}</span></div>;})}</div></div><h3 className="report-table-title">By category</h3><div className="table-container"><table><thead><tr><th>Category</th><th>Products</th><th>Units in stock</th><th>Inventory value</th></tr></thead><tbody>{categorySummary.map(item => <tr key={item.name}><td className="product-name">{item.name}</td><td>{item.count}</td><td>{item.units.toLocaleString("en-IN")}</td><td>₹{item.value.toLocaleString("en-IN")}</td></tr>)}</tbody></table></div></>}
          </section>
        ) : activePage === "Settings" ? (
          <section className="product-section settings-page"><div className="section-header"><div><span className="section-eyebrow">PREFERENCES</span><h2>Workspace settings</h2><p>Choose how SuperMart looks on this device.</p></div></div><div className="settings-row"><div className="settings-theme-icon"><Icon name={theme === "dark" ? "moon" : "sun"}/></div><div><strong>Appearance</strong><span>Your theme is saved in this browser and applies across the site.</span></div><ThemeToggle theme={theme} onToggle={toggleTheme}/></div><div className="settings-note"><Icon name="shield" size={17}/> Product and supplier data continue to use your configured data service.</div></section>
        ) : (
          <section className="placeholder-section">
            <div className="placeholder-icon">🚧</div>
            <h2>{activePage}</h2>
            <p>
              This section will be developed in the next stage of your
              inventory management project.
            </p>
            <button
              className="add-button"
              onClick={() => handleNavigation("Dashboard")}
            >
              Back to Dashboard
            </button>
          </section>
        )}

        </motion.div></AnimatePresence>
      </main>

      {/* ADD / EDIT PRODUCT MODAL */}
      <AnimatePresence>
      {showModal && (
        <motion.div className="modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowModal(false)}>
          <motion.div className="product-modal" role="dialog" aria-modal="true" aria-labelledby="product-modal-title" initial={{ opacity: 0, y: 15, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.98 }} transition={{ type: "spring", stiffness: 280, damping: 25 }} onClick={event => event.stopPropagation()}>

            <div className="modal-header">
              <div>
                <h2 id="product-modal-title">
                  {editingId !== null ? "Edit Product" : "Add New Product"}
                </h2>
                <p>Enter your product information below.</p>
              </div>

              <button
                className="close-button"
                onClick={() => setShowModal(false)}
              >
                <Icon name="close" size={17}/>
              </button>
            </div>

            {formError && <p className="login-error" role="alert">{formError}</p>}

            <form onSubmit={handleSubmit}>
              <label htmlFor="product-name">Product Name</label>
              <input
                id="product-name"
                required
                type="text"
                placeholder="Enter product name"
                value={form.name}
                onChange={e =>
                  setForm({ ...form, name: e.target.value })
                }
              />

              <label htmlFor="product-category">Category</label>
              <select
                id="product-category"
                value={form.category}
                onChange={e =>
                  setForm({ ...form, category: e.target.value })
                }
              >
                {categories.map(item => (
                  <option key={item}>{item}</option>
                ))}
              </select>

              <label>Price (₹)</label>
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                placeholder="Enter price"
                value={form.price}
                onChange={e =>
                  setForm({ ...form, price: e.target.value })
                }
              />

              <label htmlFor="product-quantity">Quantity</label>
              <input
                id="product-quantity"
                required
                type="number"
                min="0"
                step="1"
                placeholder="Enter quantity"
                value={form.quantity}
                onChange={e =>
                  setForm({ ...form, quantity: e.target.value })
                }
              />

              <div className="modal-actions">
                <button
                  type="button"
                  className="cancel-button"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>

                <button type="submit" className="save-button" disabled={saving}>
                  {saving ? "Saving…" : editingId !== null ? "Update Product" : "Save Product"}
                </button>
              </div>
            </form>

          </motion.div>
        </motion.div>
      )}

      {supplierModalOpen && <motion.div className="modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSupplierModalOpen(false)}><motion.div className="product-modal supplier-modal" role="dialog" aria-modal="true" aria-labelledby="supplier-modal-title" initial={{ opacity: 0, y: 15, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.98 }} onClick={event => event.stopPropagation()}><div className="modal-header"><div><h2 id="supplier-modal-title">{supplierEditingId === null ? "Add supplier" : "Edit supplier"}</h2><p>Keep supplier details up to date.</p></div><button className="close-button" type="button" aria-label="Close supplier form" onClick={() => setSupplierModalOpen(false)}><Icon name="close" size={17}/></button></div>{supplierFormError && <p className="login-error" role="alert">{supplierFormError}</p>}<form onSubmit={handleSupplierSubmit}><label htmlFor="supplier-name">Supplier name</label><input id="supplier-name" value={supplierForm.name} onChange={event => setSupplierForm({ ...supplierForm, name: event.target.value })} required/><label htmlFor="supplier-category">Category</label><input id="supplier-category" value={supplierForm.category} onChange={event => setSupplierForm({ ...supplierForm, category: event.target.value })} required/><label htmlFor="supplier-contact">Contact person</label><input id="supplier-contact" value={supplierForm.contact} onChange={event => setSupplierForm({ ...supplierForm, contact: event.target.value })} required/><label htmlFor="supplier-email">Email</label><input id="supplier-email" type="email" value={supplierForm.email} onChange={event => setSupplierForm({ ...supplierForm, email: event.target.value })} required/><label htmlFor="supplier-phone">Phone</label><input id="supplier-phone" type="tel" value={supplierForm.phone} onChange={event => setSupplierForm({ ...supplierForm, phone: event.target.value })} required/><label htmlFor="supplier-status">Status</label><select id="supplier-status" value={supplierForm.status} onChange={event => setSupplierForm({ ...supplierForm, status: event.target.value })}><option>Active</option><option>Inactive</option></select><div className="modal-actions"><button className="cancel-button" type="button" onClick={() => setSupplierModalOpen(false)}>Cancel</button><button className="save-button" type="submit" disabled={supplierSaving}>{supplierSaving ? "Saving…" : supplierEditingId === null ? "Save supplier" : "Update supplier"}</button></div></form></motion.div></motion.div>}

      {supplierDeleteTarget && <motion.div className="modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSupplierDeleteTarget(null)}><motion.div className="confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="supplier-delete-title" initial={{ opacity: 0, y: 12, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} onClick={event => event.stopPropagation()}><span className="confirm-icon"><Icon name="close"/></span><h2 id="supplier-delete-title">Delete this supplier?</h2><p><strong>{supplierDeleteTarget.name}</strong> will be removed from this demo supplier list.</p><div className="modal-actions"><button className="cancel-button" onClick={() => setSupplierDeleteTarget(null)}>Keep supplier</button><button className="delete-confirm-button" onClick={confirmDeleteSupplier}>Delete supplier</button></div></motion.div></motion.div>}

      {deleteTarget && <motion.div className="modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDeleteTarget(null)}><motion.div className="confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-title" initial={{ opacity: 0, y: 12, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} onClick={event => event.stopPropagation()}><span className="confirm-icon"><Icon name="close"/></span><h2 id="delete-title">Delete this product?</h2><p><strong>{deleteTarget.name}</strong> will be removed from your inventory.</p><div className="modal-actions"><button className="cancel-button" onClick={() => setDeleteTarget(null)}>Keep product</button><button className="delete-confirm-button" onClick={confirmDeleteProduct}>Delete product</button></div></motion.div></motion.div>}
      </AnimatePresence>

    </motion.div></AnimatePresence>
  );
}

export default App;
