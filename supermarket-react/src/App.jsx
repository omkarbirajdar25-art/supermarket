
import { useEffect, useMemo, useRef, useState, lazy, Suspense } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowDownRight, ArrowLeftRight, ArrowRight, ArrowUpRight, Bell, CalendarDays, ChartNoAxesColumnIncreasing, ChevronDown, Clock3, Eye, EyeOff, LayoutDashboard, Leaf, LogOut, Menu, Moon, Package, Plus, RotateCcw, Search, Settings as SettingsIcon, ShieldCheck, ShoppingBasket, Sun, Tag, TrendingUp, UserRound, UsersRound, X } from "lucide-react";
import { appConfig } from "./config/appConfig";
import { getCurrentUser, registerCustomer, requestCustomerPasswordReset, signIn, signInCustomer, signInWithGoogle, signOut } from "./services/authService";
import { productService } from "./services/productService";
import { getProductPhoto, productPlaceholderUrl } from "./data/productPhotos";
import { supplierService } from "./services/supplierService";
import { orderService } from "./services/orderService";
import { customerService } from "./services/customerService";
import { stockService } from "./services/stockService";
import { useTheme } from "./hooks/useTheme";
import LandingPage from "./components/LandingPage.jsx";
import Storefront from "./components/Storefront.jsx";
import "./App.css";

const InventoryAnalytics = lazy(() => import("./components/InventoryAnalytics.jsx"));

const menuItems = [
  { name: "Dashboard", icon: "dashboard" },
  { name: "Products", icon: "products" },
  { name: "Categories", icon: "categories" },
  { name: "Stock Management", icon: "stock" },
  { name: "Suppliers", icon: "suppliers" },
  { name: "Orders", icon: "orders" },
  { name: "Customers", icon: "customers" },
  { name: "Reports", icon: "reports" },
  { name: "Settings", icon: "settings" }
];

function Icon({ name, size = 18 }) {
  const iconMap = {
    dashboard: LayoutDashboard, products: Package, stock: ArrowLeftRight,
    suppliers: UsersRound, reports: ChartNoAxesColumnIncreasing, settings: SettingsIcon,
    categories: Tag, orders: ShoppingBasket, customers: UsersRound,
    search: Search, plus: Plus, arrow: ArrowRight, leaf: Leaf, shield: ShieldCheck,
    clock: Clock3, close: X, sun: Sun, moon: Moon, bell: Bell,
    calendar: CalendarDays, chevron: ChevronDown, eye: Eye, eyeOff: EyeOff,
    user: UserRound, trend: TrendingUp, up: ArrowUpRight, down: ArrowDownRight,
    box: Package, arrows: ArrowLeftRight, users: UsersRound, chart: ChartNoAxesColumnIncreasing
  };
  const IconComponent = iconMap[name] || LayoutDashboard;
  return <IconComponent aria-hidden="true" size={size} strokeWidth={1.8}/>;
}

function InventoryProductImage({ product }) {
  const photo = getProductPhoto(product);
  const src = photo || productPlaceholderUrl;
  return <img className={`inventory-product-thumb ${photo ? "" : "is-product-placeholder"}`} src={src} alt={product.name} loading="lazy" onError={event => {
    event.currentTarget.classList.add("is-product-placeholder");
    if (event.currentTarget.src !== new URL(productPlaceholderUrl, window.location.href).href) event.currentTarget.src = productPlaceholderUrl;
  }} />;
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
const staggerVariants = { hidden: {}, visible: { transition: { staggerChildren: 0.07 } } };
const itemVariants = { hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0, transition: { duration: 0.38 } } };

function ThemeToggle({ theme, onToggle }) {
  return <motion.button className="theme-toggle" type="button" aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`} title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`} onClick={onToggle} whileHover={{ scale: 1.07 }} whileTap={{ scale: 0.93 }}><AnimatePresence mode="wait" initial={false}><motion.span key={theme} initial={{ opacity: 0, rotate: -60, scale: 0.7 }} animate={{ opacity: 1, rotate: 0, scale: 1 }} exit={{ opacity: 0, rotate: 60, scale: 0.7 }} transition={{ duration: 0.18 }}><Icon name={theme === "dark" ? "sun" : "moon"}/></motion.span></AnimatePresence></motion.button>;
}

function routeForPath(pathname) {
  const path = pathname.split("?")[0];
  if (path === "/" || path === "/about") return "landing";
  if (path === "/shop" || path === "/cart" || path === "/checkout" || path === "/orders" || path.startsWith("/orders/") || path === "/wishlist" || path.startsWith("/category/") || path.startsWith("/product/")) return "store";
  if (path === "/login") return "login";
  if (path === "/dashboard") return "dashboard";
  return "not-found";
}

function initialAdminAuth() {
  if (!appConfig.useSeedData) return false;
  try {
    return sessionStorage.getItem("supermart.admin.session.v1") === "true";
  } catch {
    return false;
  }
}

function initialCustomerProfile() {
  if (!appConfig.useSeedData) return null;
  try {
    const saved = sessionStorage.getItem("supermart.customer.session.v1");
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

function App() {
  const [authenticated, setAuthenticated] = useState(initialAdminAuth);
  const [screen, setScreen] = useState(() => {
    const route = routeForPath(window.location.pathname);
    return route === "dashboard" && !initialAdminAuth() ? "login" : route;
  });
  const [theme, toggleTheme] = useTheme();
  const [loginRole, setLoginRole] = useState(() => new URLSearchParams(window.location.search).get("role") === "customer" ? "customer" : "admin");
  const [customerMode, setCustomerMode] = useState("login");
  const [customerName, setCustomerName] = useState("");
  const [customerConfirmPassword, setCustomerConfirmPassword] = useState("");
  const [demoCustomer, setDemoCustomer] = useState(initialCustomerProfile);
  const [email, setEmail] = useState(() => localStorage.getItem("supermart.rememberedEmail") || "");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginNotice, setLoginNotice] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState("");
  const [products, setProducts] = useState([]);
  const [landingProducts, setLandingProducts] = useState([]);
  const [productsLoaded, setProductsLoaded] = useState(false);
  const [productsRevision, setProductsRevision] = useState(0);
  const [productsError, setProductsError] = useState("");
  const [suppliers, setSuppliers] = useState([]);
  const [suppliersLoaded, setSuppliersLoaded] = useState(false);
  const [suppliersError, setSuppliersError] = useState("");
  const [suppliersRevision, setSuppliersRevision] = useState(0);
  const [adminOrders, setAdminOrders] = useState([]);
  const [adminOrdersLoaded, setAdminOrdersLoaded] = useState(false);
  const [adminOrdersError, setAdminOrdersError] = useState("");
  const [adminOrdersRevision, setAdminOrdersRevision] = useState(0);
  const [adminCustomers, setAdminCustomers] = useState([]);
  const [adminCustomersLoaded, setAdminCustomersLoaded] = useState(false);
  const [adminCustomersError, setAdminCustomersError] = useState("");
  const [adminCustomersRevision, setAdminCustomersRevision] = useState(0);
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
  const [stockActivity, setStockActivity] = useState(() => appConfig.useSeedData ? stockService.list() : []);
  const [supplierSearch, setSupplierSearch] = useState("");
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [supplierEditingId, setSupplierEditingId] = useState(null);
  const [supplierSaving, setSupplierSaving] = useState(false);
  const [supplierFormError, setSupplierFormError] = useState("");
  const [supplierDeleteTarget, setSupplierDeleteTarget] = useState(null);
  const [supplierForm, setSupplierForm] = useState({ name: "", category: "", contact: "", email: "", phone: "", status: "Active" });
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("All");
  const [selectedAdminOrder, setSelectedAdminOrder] = useState(null);
  const [customerSearch, setCustomerSearch] = useState("");
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [stockHistorySearch, setStockHistorySearch] = useState("");
  const [stockFromDate, setStockFromDate] = useState("");
  const [stockToDate, setStockToDate] = useState("");
  const [sortBy, setSortBy] = useState("name");
  const notificationsRef = useRef(null);
  const profileRef = useRef(null);
  const [form, setForm] = useState({
    name: "",
    brand: "",
    category: "Grocery",
    originalPrice: "",
    price: "",
    quantity: "",
    image: null
  });

  const categories = [
    "Grocery",
    "Dairy",
    "Bakery",
    "Fruits",
    "Vegetables",
    "Beverages",
    "Personal Care",
    "Snacks",
    "Household",
    "Frozen",
    "Baby Care",
    "Cleaning"
  ];

  useEffect(() => {
    if (screen !== "login" || !appConfig.googleClientId) return undefined;
    let cancelled = false;
    const renderGoogleButton = () => {
      if (cancelled || !window.google?.accounts?.id) return;
      const button = document.getElementById("google-signin-button");
      if (!button) return;
      window.google.accounts.id.initialize({
        client_id: appConfig.googleClientId,
        callback: async ({ credential }) => {
          if (!credential || cancelled) return;
          setGoogleError(""); setLoginNotice(""); setGoogleLoading(true);
          try {
            const result = await signInWithGoogle(credential);
            setDemoCustomer(result?.user ? { name: result.user.name || result.user.email, email: result.user.email } : null);
            setAuthenticated(true);
            if (loginRole === "customer") navigate("/shop");
            else navigate("/dashboard");
            setLoginNotice(`Welcome${result?.user?.name ? `, ${result.user.name}` : ""}.`);
          } catch (error) {
            setGoogleError(error.status === 503
              ? "Google sign-in is temporarily unavailable. Check the backend connection and try again."
              : error.status >= 500
                ? "Google sign-in could not be completed by the server. Check the Django terminal for details, then try again."
                : error.status === 401
                  ? "Google could not verify this sign-in. Please choose your Google account again."
                  : "Google sign-in failed. Please try again.");
          } finally { setGoogleLoading(false); }
        },
        auto_select: false,
        cancel_on_tap_outside: true,
      });
      window.google.accounts.id.renderButton(button, { theme: "outline", size: "large", text: "continue_with", shape: "rectangular", width: 320 });
    };
    if (window.google?.accounts?.id) renderGoogleButton();
    else {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true; script.defer = true;
      script.onload = renderGoogleButton;
      script.onerror = () => { if (!cancelled) setGoogleError("Google sign-in could not load. Check your connection and try again."); };
      document.head.appendChild(script);
    }
    return () => { cancelled = true; };
  }, [screen, loginRole]);

  function navigate(path) {
    if (path === "/dashboard") {
      setProductsLoaded(false);
      setProductsError("");
    }
    window.history.pushState({}, "", path);
    if (path.startsWith("/login")) setLoginRole(new URLSearchParams(path.split("?")[1] || "").get("role") === "customer" ? "customer" : "admin");
    setScreen(routeForPath(path));
  }

  useEffect(() => {
    if (appConfig.useSeedData) return undefined;
    let active = true;
    try { if (!sessionStorage.getItem("supermart.refreshToken.v1")) return undefined; } catch { return undefined; }
    getCurrentUser().then(profile => {
      if (!active || !profile) return;
      if (profile.role === "ADMIN") {
        setAuthenticated(true);
        if (window.location.pathname === "/dashboard") setScreen("dashboard");
      } else {
        setDemoCustomer({ name: profile.name || profile.email, email: profile.email });
        if (window.location.pathname === "/dashboard") {
          window.history.replaceState({}, "", "/shop");
          setScreen("store");
        }
      }
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    function handlePopState() {
      const route = routeForPath(window.location.pathname);
      setLoginRole(new URLSearchParams(window.location.search).get("role") === "customer" ? "customer" : "admin");
      if (route === "dashboard" && !authenticated) {
        window.history.replaceState({}, "", "/login");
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
    if (window.location.pathname === "/dashboard" && !authenticated) {
      if (!appConfig.useSeedData) {
        try { if (sessionStorage.getItem("supermart.refreshToken.v1")) return; } catch { /* continue to the sign-in route */ }
      }
      window.history.replaceState({}, "", "/login");
    }
  }, [authenticated]);

  useEffect(() => {
    if (!showModal && !deleteTarget && !supplierModalOpen && !supplierDeleteTarget && !selectedAdminOrder && !resetConfirmOpen && !notificationsOpen && !profileOpen) return undefined;
    function closeOnEscape(event) {
      if (event.key === "Escape") {
        setShowModal(false);
        setDeleteTarget(null);
        setSupplierModalOpen(false);
        setSupplierDeleteTarget(null);
        setSelectedAdminOrder(null);
        setResetConfirmOpen(false);
        setNotificationsOpen(false);
        setProfileOpen(false);
      }
    }
    function closePopovers(event) {
      if (notificationsOpen && notificationsRef.current && !notificationsRef.current.contains(event.target)) {
        setNotificationsOpen(false);
      }
      if (profileOpen && profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    }
    window.addEventListener("keydown", closeOnEscape);
    document.addEventListener("mousedown", closePopovers);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("mousedown", closePopovers);
    };
  }, [showModal, deleteTarget, supplierModalOpen, supplierDeleteTarget, selectedAdminOrder, resetConfirmOpen, notificationsOpen, profileOpen]);

  useEffect(() => {
    if (screen !== "dashboard" || !authenticated) return;
    let active = true;
    productService.list()
      .then(records => {
        if (!Array.isArray(records)) throw new Error("The products API must return a list of products.");
        if (active) {
          setProducts(records);
          setProductsLoaded(true);
          if (appConfig.useSeedData) setStockActivity(stockService.list());
          else stockService.list().then(rows => { if (active && Array.isArray(rows)) setStockActivity(rows); }).catch(() => {});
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
  }, [screen, authenticated, productsRevision, activePage]);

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

  useEffect(() => {
    if (screen !== "dashboard" || !authenticated || !["Dashboard", "Orders", "Customers"].includes(activePage)) return;
    let active = true;
    orderService.list()
      .then(records => {
        if (!Array.isArray(records)) throw new Error("The orders API must return a list of orders.");
        if (active) { setAdminOrders(records); setAdminOrdersLoaded(true); }
      })
      .catch(error => {
        if (!active) return;
        if (error.status === 401) { setAuthenticated(false); navigate("/login"); setLoginError("Your session has expired. Please sign in again."); }
        else setAdminOrdersError(error.message);
      });
    return () => { active = false; };
  }, [screen, authenticated, activePage, adminOrdersRevision]);

  useEffect(() => {
    if (screen !== "dashboard" || !authenticated || !["Dashboard", "Customers"].includes(activePage)) return;
    let active = true;
    customerService.list()
      .then(records => {
        if (!Array.isArray(records)) throw new Error("The customers API must return a list of customers.");
        if (active) { setAdminCustomers(records); setAdminCustomersLoaded(true); }
      })
      .catch(error => {
        if (!active) return;
        if (error.status === 401) { setAuthenticated(false); navigate("/login"); setLoginError("Your session has expired. Please sign in again."); }
        else setAdminCustomersError(error.message);
      });
    return () => { active = false; };
  }, [screen, authenticated, activePage, adminCustomersRevision]);

  const totalStock = products.reduce(
    (sum, product) => sum + product.quantity, 0
  );

  const lowStock = products.filter(
    product => product.quantity > 0 && product.quantity <= 10
  ).length;

  const outOfStock = products.filter(
    product => product.quantity === 0
  ).length;

  const attentionProducts = useMemo(
    () => products.filter(product => product.quantity <= 10),
    [products]
  );

  const inventoryValue = products.reduce(
    (sum, product) => sum + product.price * product.quantity, 0
  );

  const totalOrders = adminOrders.length;
  const totalRevenue = adminOrders
    .filter(order => order.status !== "Cancelled")
    .reduce((sum, order) => sum + (Number(order.total) || 0), 0);
  const totalCustomers = adminCustomers.length;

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
      brand: "",
      category: "Grocery",
      originalPrice: "",
      price: "",
      quantity: "",
      image: null
    });
    setShowModal(true);
  }

  function openEditModal(product) {
    setFormError("");
    setEditingId(product.id);
    setForm({
      name: product.name,
      brand: product.brand || "",
      category: product.category,
      originalPrice: product.originalPrice ? String(product.originalPrice) : "",
      price: String(product.price),
      quantity: String(product.quantity),
      image: null
    });
    setShowModal(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");

    const originalPriceVal = form.originalPrice.trim() ? Number(form.originalPrice) : undefined;
    const productData = {
      name: form.name.trim(),
      brand: form.brand.trim() || undefined,
      category: form.category,
      originalPrice: originalPriceVal,
      price: Number(form.price),
      quantity: Number(form.quantity),
      ...(form.image instanceof File ? { image: form.image } : {})
    };

    if (
      !productData.name ||
      !Number.isFinite(productData.price) ||
      !Number.isInteger(productData.quantity) ||
      productData.price <= 0 ||
      productData.quantity < 0 ||
      (originalPriceVal !== undefined && (!Number.isFinite(originalPriceVal) || originalPriceVal < productData.price))
    ) {
      setFormError("Enter a valid name, price (> 0), whole-number quantity (≥ 0), and MRP (if set) ≥ selling price.");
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

  async function handleOrderStatusChange(order, status) {
    setAdminOrdersError("");
    try {
      const updated = await orderService.update(order.id, { status });
      setAdminOrders(current => current.map(item => item.id === order.id ? { ...item, ...updated, status } : item));
      if (selectedAdminOrder?.id === order.id) {
        setSelectedAdminOrder(current => current ? { ...current, ...updated, status } : null);
      }
      if (appConfig.useSeedData) {
        setProducts(await productService.list());
        setStockActivity(stockService.list());
      }
    } catch (error) {
      setAdminOrdersError(error.message);
    }
  }

  async function handleLogin(event) {
    event.preventDefault();
    setLoginError("");
    setLoginNotice("");
    if (loginRole === "customer") {
      if (customerMode === "register" && password !== customerConfirmPassword) {
        setLoginError("Your passwords do not match.");
        return;
      }
      if (customerMode === "register" && !customerName.trim()) {
        setLoginError("Enter your name to continue.");
        return;
      }
      setLoginLoading(true);
      try {
        const result = customerMode === "register"
          ? await registerCustomer({ name: customerName, email, password })
          : await signInCustomer(email, password);
        const profile = { name: result?.user?.name || customerName.trim() || email.trim().split("@")[0], email: result?.user?.email || email.trim() };
        if (appConfig.useSeedData) {
          customerService.saveDemoProfile(profile);
          sessionStorage.setItem("supermart.customer.session.v1", JSON.stringify(profile));
        }
        setDemoCustomer(profile);
        setPassword("");
        setCustomerConfirmPassword("");
        navigate("/shop");
      } catch (error) {
        setLoginError(error.message);
      } finally {
        setLoginLoading(false);
      }
      return;
    }
    setLoginLoading(true);
    try {
      await signIn(email, password);
      setDemoCustomer(null);
      if (appConfig.useSeedData) {
        sessionStorage.removeItem("supermart.customer.session.v1");
        sessionStorage.setItem("supermart.admin.session.v1", "true");
      }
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

  async function handleCustomerPasswordReset() {
    setLoginError("");
    setLoginNotice("");
    if (!email.trim()) {
      setLoginError("Enter your email address first.");
      return;
    }
    try {
      const message = await requestCustomerPasswordReset(email);
      setLoginNotice(message);
    } catch (error) {
      setLoginError(error.message);
    }
  }

  function handleSignOut() {
    signOut();
    if (appConfig.useSeedData) sessionStorage.removeItem("supermart.admin.session.v1");
    setAuthenticated(false);
    setProfileOpen(false);
    setNotificationsOpen(false);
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
      let updated;
      let savedMovement;
      if (appConfig.useSeedData) {
        updated = await productService.update(product.id, {
          name: product.name,
          category: product.category,
          price: product.price,
          quantity: product.quantity + (stockDirection === "in" ? quantity : -quantity)
        });
      } else {
        const result = await stockService.adjust({ productId: product.id, quantity, direction: stockDirection, note: "Manual stock adjustment" });
        updated = result.product;
        savedMovement = { ...result.transaction, name: product.name };
      }
      setProducts(current => current.map(item => item.id === product.id ? updated : item));
      const movement = {
        name: product.name,
        direction: stockDirection,
        quantity,
        dateValue: stockDate,
        date: new Date(`${stockDate}T${new Date().toTimeString().slice(0, 8)}`).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }),
        note: stockDirection === "in" ? "Manual stock in" : "Manual stock out",
      };
      if (appConfig.useSeedData) {
        stockService.record(movement);
        setStockActivity(stockService.list());
      } else {
        setStockActivity(current => [savedMovement, ...current].slice(0, 50));
      }
      setStockQuantity("");
    } catch (error) {
      setStockError(error.message);
    } finally {
      setStockSaving(false);
    }
  }

  function exportReport(type = "categories") {
    const rows = type === "products"
      ? [
          ["Product ID", "Product Name", "Category", "Price", "Quantity", "Status", "Inventory Value"],
          ...products.map(item => [item.id, item.name, item.category, item.price, item.quantity, getStatus(item.quantity), item.price * item.quantity]),
        ]
      : [
          ["Category", "Products", "Units in stock", "Inventory value"],
          ...categorySummary.map(item => [item.name, item.count, item.units, item.value]),
        ];
    const csv = rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = type === "products" ? "supermart-products-inventory.csv" : "supermart-category-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleResetDemoData() {
    if (!appConfig.useSeedData) return;
    [
      "supermart.seed.products.v1",
      "supermart.seed.suppliers.v1",
      "supermart.customer.orders.v1",
      "supermart.customer.profiles.v1",
      "supermart.seed.stockActivity.v1",
      "supermart.customer.cart.v1",
      "supermart.customer.wishlist.v1",
      "supermart.customer.recent.v1",
    ].forEach(key => localStorage.removeItem(key));
    setResetConfirmOpen(false);
    setStockActivity([]);
    setProducts(await productService.list());
    setSuppliers(await supplierService.list());
    setAdminOrders(await orderService.list());
    setAdminCustomers(await customerService.list());
  }

  if (screen === "landing") {
    return (
      <LandingPage
        products={landingProducts}
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigate={navigate}
      />
    );
  }

  if (screen === "store") {
    return (
      <Storefront
        theme={theme}
        onToggleTheme={toggleTheme}
        customerProfile={demoCustomer}
        onCustomerSignOut={() => {
          signOut();
          if (appConfig.useSeedData) sessionStorage.removeItem("supermart.customer.session.v1");
          setDemoCustomer(null);
          navigate("/");
        }}
        onCustomerLogin={() => navigate("/login?role=customer")}
        onAdminLogin={() => navigate("/login")}
      />
    );
  }

  if (screen === "login") {
    const isCustomer = loginRole === "customer";
    return (
      <AnimatePresence mode="wait" initial={false}><motion.main key="login" className="login-page" variants={pageVariants} initial="hidden" animate="visible" exit="exit">
        <section className="login-aside"><button className="login-back" onClick={() => navigate("/")}>&larr; <span>Back to home</span></button><a className="landing-brand" href="/"><span className="brand-mark"><Leaf size={18}/></span> SuperMart</a><ThemeToggle theme={theme} onToggle={toggleTheme}/><div className="login-aside-copy"><span className="eyebrow"><span className="eyebrow-dot"/> {isCustomer ? "EVERYDAY GROCERY SHOPPING" : "STORE MANAGEMENT"}</span><h1>{isCustomer ? <>Good things<br/>are <span>close by.</span></> : <>Good to see<br/>you <span>again.</span></>}</h1><p>{isCustomer ? "Sign in to explore your local store catalogue." : "Sign in to pick up where your store left off."}</p></div><div className="aside-bottom">{isCustomer ? "Fresh finds for the everyday." : "A clearer day starts with a clearer view."}</div></section>
        <section className="login-main"><div className="login-card">
          <div className="login-role-switch" role="group" aria-label="Choose sign-in type"><button type="button" className={!isCustomer ? "selected" : ""} onClick={() => { setLoginRole("admin"); setPassword(""); setCustomerConfirmPassword(""); setLoginError(""); setGoogleError(""); setLoginNotice(""); }}>Store team</button><button type="button" className={isCustomer ? "selected" : ""} onClick={() => { setLoginRole("customer"); setPassword(""); setLoginError(""); setGoogleError(""); setLoginNotice(""); }}>Customer</button></div>
          <span className="login-kicker">{isCustomer ? appConfig.googleClientId ? "GOOGLE CUSTOMER SIGN-IN" : appConfig.useSeedData ? "SHOPPER PREVIEW" : "CUSTOMER ACCOUNT" : "WELCOME BACK"}</span><h2>{isCustomer ? customerMode === "register" ? appConfig.useSeedData ? "Create a demo profile" : "Create your account" : "Welcome to your store" : "Sign in to SuperMart"}</h2><p className="login-intro">{isCustomer ? appConfig.googleClientId ? "Continue securely with your Google account." : appConfig.useSeedData ? "Customer sign-in is a temporary local preview. Continue without creating an account." : "Sign in or register using your store's customer account service." : "Use your store team account to continue."}</p>
          <form onSubmit={handleLogin} className="login-form">
            {isCustomer && customerMode === "register" && <><label htmlFor="customer-name">Your name</label><input id="customer-name" autoComplete="name" value={customerName} onChange={event => setCustomerName(event.target.value)} placeholder={appConfig.useSeedData ? "Name for this demo" : "Your name"} required/></>}
            <label htmlFor="login-email">{isCustomer ? "Email address" : "Email address"}</label><input id="login-email" type="email" autoComplete="username" placeholder="you@example.com" value={email} onChange={event => setEmail(event.target.value)} required />
            <label htmlFor="login-password">Password</label><div className="password-field"><input id="login-password" type={showPassword ? "text" : "password"} autoComplete={customerMode === "register" && isCustomer ? "new-password" : "current-password"} minLength={isCustomer ? 8 : undefined} placeholder={isCustomer && appConfig.useSeedData ? "Demo only - do not use a real password" : "Enter your password"} value={password} onChange={event => setPassword(event.target.value)} required /><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"}><Icon name={showPassword ? "eyeOff" : "eye"}/></button></div>
            {isCustomer && customerMode === "register" && <><label htmlFor="customer-confirm-password">Confirm password</label><input id="customer-confirm-password" type={showPassword ? "text" : "password"} autoComplete="new-password" minLength="8" value={customerConfirmPassword} onChange={event => setCustomerConfirmPassword(event.target.value)} required/></>}
            {isCustomer && customerMode === "login" && !appConfig.useSeedData && <button type="button" className="customer-forgot-link" onClick={handleCustomerPasswordReset}>Forgot password?</button>}
            {!isCustomer && <div className="login-options"><label><input type="checkbox" checked={rememberMe} onChange={event => setRememberMe(event.target.checked)}/> Remember me</label><button type="button" onClick={() => { setLoginError(""); setLoginNotice("Password resets are handled by your store administrator. Please contact them for help."); }}>Forgot password?</button></div>}
            {loginError && <p className="login-error" role="alert">{loginError}</p>}
            {loginNotice && <p className="login-notice" role="status">{loginNotice}</p>}
            <button className="login-submit" type="submit" disabled={loginLoading}>{loginLoading ? <><span className="button-spinner"/> Continuing...</> : isCustomer ? customerMode === "register" ? <>{appConfig.useSeedData ? "Create demo profile" : "Create account"} <ArrowRight size={16}/></> : <>Continue to shop <ArrowRight size={16}/></> : <>Sign in <ArrowRight size={16}/></>}</button>
          </form>
          {!isCustomer && <div className="google-login-wrap"><span className="login-divider"><span>Or continue with Google</span></span>{appConfig.googleClientId ? <><div id="google-signin-button" aria-label="Sign in with Google"/>{googleLoading && <p className="login-notice" role="status">Signing in with Google…</p>}{googleError && <p className="login-error google-login-error" role="alert">{googleError}</p>}</> : <p className="backend-login-note">Google sign-in is not configured yet. Add VITE_GOOGLE_CLIENT_ID to supermarket-react/.env.local.</p>}</div>}
          {isCustomer ? <><div className="google-login-wrap customer-google-card"><span className="demo-label">{appConfig.googleClientId ? "SIGN IN WITH GOOGLE" : "GOOGLE SIGN-IN SETUP REQUIRED"}</span>{appConfig.googleClientId ? <><div id="google-signin-button" aria-label="Sign in with Google"/>{googleLoading && <p className="login-notice" role="status">Signing in with Google…</p>}{googleError && <p className="login-error google-login-error" role="alert">{googleError}</p>}<p className="google-login-hint">Your account and orders are saved by the store.</p></> : <p className="backend-login-note">Add the Google Web client ID to enable customer Google sign-in.</p>}</div><button className="login-mode-toggle" type="button" onClick={() => { setCustomerMode(customerMode === "register" ? "login" : "register"); setCustomerConfirmPassword(""); setLoginError(""); setLoginNotice(""); }}>{customerMode === "register" ? "Already have an account? Sign in" : appConfig.useSeedData ? "Use demo email login" : "Use email and password"}</button></> : <>{appConfig.useSeedData ? <div className="demo-credentials"><span className="demo-label">LOCAL ADMIN DEMO LOGIN</span><p><span>Email</span><code>admin@supermart.com</code></p><p><span>Password</span><code>Admin@123</code></p></div> : <p className="backend-login-note">Sign in using an account configured by your backend.</p>}<button className="login-mode-toggle" type="button" onClick={() => navigate("/login?role=customer")}>Shopping instead? Open customer preview</button></>}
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
      {mobileMenu && <button type="button" className="sidebar-backdrop" aria-label="Close navigation menu" onClick={() => setMobileMenu(false)}/>}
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
          <div>
            <strong>Inventory System</strong>
            <span>Version 3.0</span>
          </div>
          <button type="button" className="sidebar-logout" onClick={handleSignOut} title="Logout">
            <LogOut size={16} /> <span className="nav-label">Logout</span>
          </button>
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
            <label className="global-search">
              <Icon name="search"/>
              <input
                aria-label="Search products"
                placeholder="Search inventory..."
                value={search}
                onChange={event => setSearch(event.target.value)}
                onKeyDown={event => {
                  if (event.key === "Enter" && !["Dashboard", "Products", "Stock Management"].includes(activePage)) {
                    handleNavigation("Products");
                  }
                }}
              />
            </label>
            <span className="current-date"><Icon name="calendar" size={15}/>{new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short" }).format(new Date())}</span>
            <ThemeToggle theme={theme} onToggle={toggleTheme}/>
            <div className="notification-wrap" ref={notificationsRef}>
              <motion.button className="icon-button notification-button" type="button" aria-label={`${attentionProducts.length} stock alerts`} aria-expanded={notificationsOpen} onClick={() => { setNotificationsOpen(value => !value); setProfileOpen(false); }} whileTap={{ scale: 0.92 }}>
                <Icon name="bell"/>
                {attentionProducts.length > 0 && <span className="notification-badge">{attentionProducts.length}</span>}
              </motion.button>
              <AnimatePresence>
                {notificationsOpen && (
                  <motion.div className="notification-panel" initial={{ opacity: 0, y: -7, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -5 }}>
                    <strong>Inventory alerts</strong>
                    {attentionProducts.slice(0, 5).map(product => (
                      <button
                        type="button"
                        className="notification-item"
                        key={product.id}
                        onClick={() => {
                          setNotificationsOpen(false);
                          setStockProductId(String(product.id));
                          setStockDirection("in");
                          handleNavigation("Stock Management");
                        }}
                      >
                        <span className="notification-dot"/>
                        <span>{product.name}<small>{product.quantity === 0 ? "Out of stock" : `${product.quantity} units remaining`}</small></span>
                      </button>
                    ))}
                    {attentionProducts.length === 0 && <p className="notification-clear">No low stock alerts right now.</p>}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div className="profile-wrap" ref={profileRef}>
              <motion.button className="admin-profile" type="button" aria-expanded={profileOpen} onClick={() => { setProfileOpen(value => !value); setNotificationsOpen(false); }} whileTap={{ scale: 0.97 }}>
                <span className="profile-avatar"><Icon name="user" size={17}/></span><span className="profile-name">Admin</span><Icon name="chevron" size={14}/>
              </motion.button>
              <AnimatePresence>
                {profileOpen && (
                  <motion.div className="profile-menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}>
                    <strong>Store administrator</strong>
                    <button type="button" onClick={() => { setProfileOpen(false); navigate("/shop"); }}>Open storefront <Icon name="arrow" size={14}/></button>
                    <button type="button" onClick={handleSignOut}>Sign out <Icon name="arrow" size={14}/></button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {screen === "dashboard" && authenticated && !productsLoaded && !productsError && <div className="data-notice" role="status"><span className="loading-dot" /> Loading products…</div>}
        {(screen === "dashboard" ? [productsError, activePage === "Dashboard" ? adminOrdersError : "", activePage === "Dashboard" ? adminCustomersError : ""] : [productsError]).filter(Boolean).map((error, index) => <div className="data-error" role="alert" key={`${index}-${error}`}><span>{error}</span><button onClick={() => { setProductsLoaded(false); setProductsError(""); setProductsRevision(value => value + 1); if (activePage === "Dashboard") { setAdminOrdersError(""); setAdminOrdersRevision(value => value + 1); setAdminCustomersError(""); setAdminCustomersRevision(value => value + 1); } }}>Retry</button></div>)}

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

              {activePage === "Dashboard" && <motion.div className="stat-card commerce-stat" variants={itemVariants} whileHover={{ y: -4 }}><div className="stat-top"><span className="stat-icon purple"><Icon name="orders"/></span><span className="stat-label">Total Orders</span></div><h2><AnimatedValue value={totalOrders}/></h2><p>{adminOrdersLoaded ? "Orders in your store" : "Loading order data"}</p></motion.div>}
              {activePage === "Dashboard" && <motion.div className="stat-card commerce-stat" variants={itemVariants} whileHover={{ y: -4 }}><div className="stat-top"><span className="stat-icon green"><Icon name="trend"/></span><span className="stat-label">Total Revenue</span></div><h2><AnimatedValue value={totalRevenue} currency/></h2><p>{adminOrdersLoaded ? "From recorded orders" : "Loading order data"}</p></motion.div>}
              {activePage === "Dashboard" && <motion.div className="stat-card commerce-stat" variants={itemVariants} whileHover={{ y: -4 }}><div className="stat-top"><span className="stat-icon blue"><Icon name="customers"/></span><span className="stat-label">Total Customers</span></div><h2><AnimatedValue value={totalCustomers}/></h2><p>{adminCustomersLoaded ? appConfig.useSeedData ? "Local demo profiles" : "Registered customers" : "Loading customer data"}</p></motion.div>}

            </motion.section>

            {activePage === "Dashboard" && <section className="overview-grid">
              <article className="overview-card category-overview">
                <div className="overview-heading"><div><span className="section-eyebrow">INVENTORY MIX</span><h2>Stock by category</h2></div><span className="overview-tag">{categorySummary.length} categories</span></div>
                {categorySummary.length ? <div className="category-bars">{categorySummary.map((item, index) => {
                  const percent = totalStock ? Math.round(item.units / totalStock * 100) : 0;
                  return <div className="category-bar-row" key={item.name}><div className="category-label"><span>{item.name}</span><strong>{item.units.toLocaleString("en-IN")} units</strong></div><div className="category-track"><i style={{ width: `${percent}%`, animationDelay: `${index * 70}ms` }}/></div></div>;
                })}</div> : <div className="report-empty">Add products to see your inventory mix.</div>}
              </article>
              <article className="overview-card attention-card">
                <div className="overview-heading"><div><span className="section-eyebrow">NEEDS ATTENTION</span><h2>Restock soon</h2></div><span className="attention-count">{attentionProducts.length}</span></div>
                <div className="attention-list">
                  {attentionProducts.slice(0, 4).map(product => (
                    <div className="attention-row" key={product.id}>
                      <span className={`attention-dot ${product.quantity === 0 ? "out" : ""}`}/>
                      <span>{product.name}</span>
                      <strong>{product.quantity === 0 ? "Out of stock" : `${product.quantity} left`}</strong>
                    </div>
                  ))}
                  {attentionProducts.length === 0 && <div className="attention-empty"><Icon name="shield" size={21}/> Everything is looking well stocked.</div>}
                </div>
                <button className="text-link" onClick={() => handleNavigation("Stock Management")}>Review stock <Icon name="arrow" size={15}/></button>
              </article>
            </section>}

            {activePage === "Dashboard" && <Suspense fallback={<div className="analytics-loading">Preparing analytics…</div>}><InventoryAnalytics categorySummary={categorySummary} movements={stockActivity} orders={adminOrders}/></Suspense>}

            {activePage === "Stock Management" && <section className="stock-workspace">
              <article className="stock-adjust-card"><div className="section-header"><div><span className="section-eyebrow">INVENTORY CONTROL</span><h2>Record a stock movement</h2><p>Apply incoming deliveries or outgoing stock to a product.</p></div></div><div className="stock-tabs"><button className={stockDirection === "in" ? "selected" : ""} onClick={() => setStockDirection("in")} type="button">Stock in</button><button className={stockDirection === "out" ? "selected" : ""} onClick={() => setStockDirection("out")} type="button">Stock out</button></div><form className="stock-form" onSubmit={handleStockAdjustment}><label htmlFor="stock-product">Product</label><select id="stock-product" value={stockProductId} onChange={event => setStockProductId(event.target.value)} required><option value="">Choose a product</option>{products.map(product => <option key={product.id} value={product.id}>{product.name} · {product.quantity} in stock</option>)}</select><label htmlFor="stock-quantity">Quantity</label><input id="stock-quantity" type="number" min="1" step="1" value={stockQuantity} onChange={event => setStockQuantity(event.target.value)} placeholder="Enter units" required/><label htmlFor="stock-date">Transaction date</label><input id="stock-date" type="date" value={stockDate} onChange={event => setStockDate(event.target.value)} required/><p className="stock-hint">{stockDirection === "in" ? "Incoming items will be added to current stock." : "Outgoing items will be deducted from current stock."}</p>{stockError && <p className="login-error" role="alert">{stockError}</p>}<button className="save-button" type="submit" disabled={stockSaving}>{stockSaving ? "Saving movement…" : stockDirection === "in" ? "Record stock in" : "Record stock out"}</button></form></article>
              <article className="stock-history-card"><div className="overview-heading"><div><span className="section-eyebrow">RECENT ACTIVITY</span><h2>Stock movements</h2></div><span className="overview-tag">{appConfig.useSeedData ? "Saved locally" : "This session"}</span></div><div className="stock-history-filters"><label className="supplier-search"><Icon name="search"/><input aria-label="Search stock movements" placeholder="Search by product" value={stockHistorySearch} onChange={event => setStockHistorySearch(event.target.value)}/></label><label><span>From</span><input aria-label="Filter from date" type="date" value={stockFromDate} onChange={event => setStockFromDate(event.target.value)}/></label><label><span>To</span><input aria-label="Filter to date" type="date" value={stockToDate} onChange={event => setStockToDate(event.target.value)}/></label></div>{filteredStockActivity.length ? <div className="movement-list">{filteredStockActivity.map(item => <div className="movement-row" key={item.id}><span className={`movement-icon ${item.direction}`}><Icon name="arrows" size={17}/></span><div><strong>{item.name}</strong><span>{item.date}{item.note ? ` · ${item.note}` : ""}</span></div><b className={item.direction}>{item.direction === "in" ? "+" : "−"}{item.quantity}</b></div>)}</div> : <div className="movement-empty"><span className="empty-icon"><Icon name="clock" size={22}/></span><strong>{stockActivity.length ? "No matching movements" : "No movements yet"}</strong><span>{stockActivity.length ? "Adjust the search or date range." : "Stock adjustments and orders will appear here."}</span></div>}</article>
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
                            <span className="inventory-product-name"><InventoryProductImage product={product}/>{product.name}</span>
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
        ) : activePage === "Categories" ? (
          <section className="product-section">
            <div className="section-header"><div><h2>Categories</h2><p>Browse the categories represented in your current inventory.</p></div><span className="supplier-count">{categories.length} categories</span></div>
            <div className="admin-category-grid">{categories.map((name, index) => {
              const summary = categorySummary.find(item => item.name === name);
              return <motion.article className="admin-category-card" key={name} variants={itemVariants} initial="hidden" animate="visible" transition={{ delay: index * .04 }}><span className={`admin-category-mark tone-${index % 4}`}><Icon name="categories" size={19}/></span><div><h3>{name}</h3><p>{summary ? `${summary.count} products · ${summary.units} units` : "No products in this category yet"}</p></div><button className="text-link" onClick={() => { setCategory(name); handleNavigation("Products"); }}>View products <Icon name="arrow" size={14}/></button></motion.article>;
            })}</div>
          </section>
        ) : activePage === "Suppliers" ? (
          <section className="product-section">
            <div className="section-header"><div><h2>Suppliers</h2><p>Keep track of the partners who keep your shelves stocked.</p></div><div className="supplier-heading-actions"><span className="supplier-count">{suppliers.length} suppliers</span>{appConfig.useSeedData && <motion.button className="add-button" onClick={() => openSupplierModal()} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}><Icon name="plus" size={15}/> Add supplier</motion.button>}</div></div>
            <div className="supplier-search"><Icon name="search"/><input aria-label="Search suppliers" placeholder="Search suppliers by name or category" value={supplierSearch} onChange={event => setSupplierSearch(event.target.value)}/></div>
            {suppliersError && <div className="data-error" role="alert"><span>{suppliersError}</span><button onClick={() => { setSuppliersError(""); setSuppliersRevision(value => value + 1); }}>Retry</button></div>}
            {!suppliersLoaded && !suppliersError ? <div className="data-notice" role="status"><span className="loading-dot" /> Loading suppliers…</div> : suppliers.filter(supplier => `${supplier.name} ${supplier.category} ${supplier.contact}`.toLowerCase().includes(supplierSearch.toLowerCase())).length === 0 ? <div className="report-empty">No suppliers match your search.</div> : <motion.div className="supplier-grid" variants={staggerVariants} initial="hidden" animate="visible">{suppliers.filter(supplier => `${supplier.name} ${supplier.category} ${supplier.contact}`.toLowerCase().includes(supplierSearch.toLowerCase())).map(supplier => <motion.article className="supplier-card" variants={itemVariants} whileHover={{ y: -4 }} key={supplier.id}><div className="supplier-card-top"><span className="supplier-avatar">{supplier.name.slice(0, 1)}</span><span className="supplier-status">{supplier.status || "Active"}</span></div><h3>{supplier.name}</h3><p className="supplier-category">{supplier.category}</p><div className="supplier-detail"><span>CONTACT</span><strong>{supplier.contact}</strong></div><a href={`mailto:${supplier.email}`}>{supplier.email}</a><a href={`tel:${supplier.phone.replaceAll(" ", "")}`}>{supplier.phone}</a>{appConfig.useSeedData && <div className="supplier-actions"><button className="edit-button" onClick={() => openSupplierModal(supplier)}>Edit</button><button className="delete-button" onClick={() => setSupplierDeleteTarget(supplier)}>Delete</button></div>}</motion.article>)}</motion.div>}
          </section>
        ) : activePage === "Reports" ? (
          <section className="product-section reports-section">
            <div className="section-header">
              <div><h2>Inventory Reports</h2><p>A quick breakdown of your current product mix and stock value.</p></div>
              <div className="report-export-actions">
                <button className="export-button" onClick={() => exportReport("categories")}>Export Categories CSV <Icon name="arrow" size={15}/></button>
                <button className="export-button" onClick={() => exportReport("products")}>Export Products CSV <Icon name="arrow" size={15}/></button>
              </div>
            </div>
            {!productsLoaded && !productsError ? <div className="data-notice" role="status"><span className="loading-dot" /> Preparing report…</div> : products.length === 0 ? <div className="report-empty">There’s no inventory data to report yet. Add products to see a breakdown.</div> : <><div className="report-summary"><div><span>PRODUCTS</span><strong>{products.length}</strong></div><div><span>STOCK UNITS</span><strong>{totalStock.toLocaleString("en-IN")}</strong></div><div><span>LOW / OUT OF STOCK</span><strong>{lowStock} / {outOfStock}</strong></div><div><span>INVENTORY VALUE</span><strong>₹{inventoryValue.toLocaleString("en-IN")}</strong></div></div><div className="report-chart"><div className="overview-heading"><div><span className="section-eyebrow">INVENTORY VALUE</span><h2>Value by category</h2></div></div><div className="report-bars">{categorySummary.map(item => {const maxValue = Math.max(...categorySummary.map(categoryItem => categoryItem.value), 1); return <div className="report-bar-column" key={item.name}><strong>₹{item.value.toLocaleString("en-IN")}</strong><i style={{height: `${Math.max(8, item.value / maxValue * 100)}%`}}/><span>{item.name}</span></div>;})}</div></div><h3 className="report-table-title">By category</h3><div className="table-container"><table><thead><tr><th>Category</th><th>Products</th><th>Units in stock</th><th>Inventory value</th></tr></thead><tbody>{categorySummary.map(item => <tr key={item.name}><td className="product-name">{item.name}</td><td>{item.count}</td><td>{item.units.toLocaleString("en-IN")}</td><td>₹{item.value.toLocaleString("en-IN")}</td></tr>)}</tbody></table></div></>}
          </section>
        ) : activePage === "Orders" ? (
          <section className="product-section admin-data-page">
            <div className="section-header"><div><span className="section-eyebrow">{appConfig.useSeedData ? "LOCAL DEMO DATA" : "STORE DATA"}</span><h2>Orders</h2><p>Review orders, inspect items, and update fulfilment status.</p></div><span className="supplier-count">{adminOrders.length} orders</span></div>
            <div className="filter-row">
              <div className="search-box">
                <span>⌕</span>
                <input type="text" aria-label="Search orders by ID or customer" placeholder="Search orders..." value={orderSearch} onChange={event => setOrderSearch(event.target.value)}/>
              </div>
              <select aria-label="Filter orders by status" value={orderStatusFilter} onChange={event => setOrderStatusFilter(event.target.value)}>
                <option value="All">All statuses</option>
                <option value="Confirmed">Confirmed</option>
                <option value="Packed">Packed</option>
                <option value="Out for delivery">Out for delivery</option>
                <option value="Delivered">Delivered</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
            {adminOrdersError && <div className="data-error" role="alert"><span>{adminOrdersError}</span><button onClick={() => { setAdminOrdersLoaded(false); setAdminOrdersError(""); setAdminOrdersRevision(value => value + 1); }}>Retry</button></div>}
            {!adminOrdersLoaded && !adminOrdersError ? <div className="data-notice" role="status"><span className="loading-dot"/> Loading orders…</div> : adminOrders.length === 0 ? <div className="report-empty">No orders have been placed yet. Customer orders will appear here.</div> : (() => {
              const filteredOrders = adminOrders.filter(order => {
                const matchesStatus = orderStatusFilter === "All" || (order.status || "Confirmed") === orderStatusFilter;
                const haystack = `${order.id} ${order.customer?.name || ""} ${order.customer?.email || ""} ${order.customer?.phone || ""}`.toLowerCase();
                return matchesStatus && haystack.includes(orderSearch.toLowerCase());
              });
              return filteredOrders.length === 0 ? <div className="report-empty">No orders match these filters.</div> : (
                <div className="table-container">
                  <table>
                    <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Items</th><th>Total</th><th>Status</th><th>Details</th></tr></thead>
                    <tbody>
                      {filteredOrders.map(order => (
                        <tr key={order.id}>
                          <td className="product-id">{order.id}</td>
                          <td>{order.customer?.name || "Guest checkout"}<small className="table-subtext">{order.customer?.email || order.customer?.phone || ""}</small></td>
                          <td>{order.date ? new Date(order.date).toLocaleDateString("en-IN") : "—"}</td>
                          <td>{order.items?.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0) || 0}</td>
                          <td>₹{Number(order.total || 0).toLocaleString("en-IN")}</td>
                          <td><select aria-label={`Update status for order ${order.id}`} value={order.status || "Confirmed"} onChange={event => handleOrderStatusChange(order, event.target.value)}><option>Confirmed</option><option>Packed</option><option>Out for delivery</option><option>Delivered</option><option>Cancelled</option></select></td>
                          <td><button type="button" className="edit-button" onClick={() => setSelectedAdminOrder(order)}>View</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </section>
        ) : activePage === "Customers" ? (
          <section className="product-section admin-data-page">
            <div className="section-header"><div><span className="section-eyebrow">{appConfig.useSeedData ? "LOCAL DEMO PROFILES" : "STORE ACCOUNTS"}</span><h2>Customers</h2><p>Customer profiles registered through the shopping experience.</p></div><span className="supplier-count">{adminCustomers.length} customers</span></div>
            <div className="supplier-search"><Icon name="search"/><input aria-label="Search customers" placeholder="Search customers by name or email" value={customerSearch} onChange={event => setCustomerSearch(event.target.value)}/></div>
            {adminCustomersError && <div className="data-error" role="alert"><span>{adminCustomersError}</span><button onClick={() => { setAdminCustomersLoaded(false); setAdminCustomersError(""); setAdminCustomersRevision(value => value + 1); }}>Retry</button></div>}
            {!adminCustomersLoaded && !adminCustomersError ? <div className="data-notice" role="status"><span className="loading-dot"/> Loading customers…</div> : adminCustomers.length === 0 ? <div className="report-empty">No customer profiles are available yet.</div> : (() => {
              const filteredCustomers = adminCustomers.filter(customer => `${customer.name || ""} ${customer.email || ""}`.toLowerCase().includes(customerSearch.toLowerCase()));
              return filteredCustomers.length === 0 ? <div className="report-empty">No customers match your search.</div> : (
                <div className="table-container">
                  <table>
                    <thead><tr><th>Customer</th><th>Email</th><th>Joined</th><th>Orders</th><th>Total Spend</th></tr></thead>
                    <tbody>
                      {filteredCustomers.map(customer => {
                        const customerOrders = adminOrders.filter(order => order.customer?.email?.toLowerCase() === customer.email?.toLowerCase());
                        const spend = customerOrders.filter(order => order.status !== "Cancelled").reduce((sum, order) => sum + (Number(order.total) || 0), 0);
                        return (
                          <tr key={customer.id || customer.email}>
                            <td className="product-name">{customer.name || "Shopper"}</td>
                            <td>{customer.email}</td>
                            <td>{customer.createdAt ? new Date(customer.createdAt).toLocaleDateString("en-IN") : "—"}</td>
                            <td>{customerOrders.length}</td>
                            <td>₹{spend.toLocaleString("en-IN")}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </section>
        ) : activePage === "Settings" ? (
          <section className="product-section settings-page">
            <div className="section-header"><div><span className="section-eyebrow">PREFERENCES</span><h2>Workspace settings</h2><p>Choose how SuperMart looks and behaves on this device.</p></div></div>
            <div className="settings-row"><div className="settings-theme-icon"><Icon name={theme === "dark" ? "moon" : "sun"}/></div><div><strong>Appearance</strong><span>Your theme is saved in this browser and applies across the site.</span></div><ThemeToggle theme={theme} onToggle={toggleTheme}/></div>
            {appConfig.useSeedData && (
              <div className="settings-row">
                <div className="settings-theme-icon"><RotateCcw size={18}/></div>
                <div><strong>Demo data</strong><span>Restore the default products, suppliers, orders, and stock movements saved in this browser.</span></div>
                <button type="button" className="delete-button" onClick={() => setResetConfirmOpen(true)}>Reset demo data</button>
              </div>
            )}
            <div className="settings-note"><Icon name="shield" size={17}/> Product and supplier data continue to use your configured data service.</div>
          </section>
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

              <label htmlFor="product-brand">Brand (optional)</label>
              <input
                id="product-brand"
                type="text"
                placeholder="e.g. Amul, Fortune, India Gate"
                value={form.brand}
                onChange={e =>
                  setForm({ ...form, brand: e.target.value })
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

              <label htmlFor="product-mrp">Original MRP (₹, optional)</label>
              <input
                id="product-mrp"
                type="number"
                min="0.01"
                step="0.01"
                placeholder="Leave blank if no discount"
                value={form.originalPrice}
                onChange={e =>
                  setForm({ ...form, originalPrice: e.target.value })
                }
              />

              <label htmlFor="product-price">Selling Price (₹)</label>
              <input
                id="product-price"
                required
                type="number"
                min="0.01"
                step="0.01"
                placeholder="Enter selling price"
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

              <label htmlFor="product-image">Product image (optional)</label>
              <input
                id="product-image"
                type="file"
                accept="image/*"
                onChange={event => setForm({ ...form, image: event.target.files?.[0] || null })}
              />
              {editingId !== null && products.find(product => product.id === editingId)?.image && <small className="form-help">Choose a file to replace the current product image.</small>}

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

      {selectedAdminOrder && (
        <motion.div className="modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedAdminOrder(null)}>
          <motion.div className="product-modal order-detail-modal" role="dialog" aria-modal="true" aria-labelledby="order-detail-title" initial={{ opacity: 0, y: 15, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.98 }} onClick={event => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 id="order-detail-title">Order {selectedAdminOrder.id}</h2>
                <p>{selectedAdminOrder.date ? new Date(selectedAdminOrder.date).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : ""}</p>
              </div>
              <button className="close-button" type="button" aria-label="Close order details" onClick={() => setSelectedAdminOrder(null)}><Icon name="close" size={17}/></button>
            </div>
            <div className="order-detail-meta">
              <div><span>Customer</span><strong>{selectedAdminOrder.customer?.name || "Guest checkout"}</strong></div>
              <div><span>Contact</span><strong>{selectedAdminOrder.customer?.phone || selectedAdminOrder.customer?.email || "—"}</strong></div>
              <div><span>Delivery slot</span><strong>{selectedAdminOrder.slot || "—"}</strong></div>
              <div><span>Status</span><strong>{selectedAdminOrder.status || "Confirmed"}</strong></div>
              {selectedAdminOrder.customer?.address && <div className="wide"><span>Address</span><strong>{selectedAdminOrder.customer.address}</strong></div>}
            </div>
            <div className="order-detail-items">
              {(selectedAdminOrder.items || []).map(item => (
                <div key={item.id}>
                  <span>{item.name} × {item.quantity}</span>
                  <strong>₹{((Number(item.price) || 0) * (Number(item.quantity) || 0)).toLocaleString("en-IN")}</strong>
                </div>
              ))}
            </div>
            <div className="order-detail-total">
              <span>Order Total</span>
              <strong>₹{Number(selectedAdminOrder.total || 0).toLocaleString("en-IN")}</strong>
            </div>
          </motion.div>
        </motion.div>
      )}

      {resetConfirmOpen && (
        <motion.div className="modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setResetConfirmOpen(false)}>
          <motion.div className="confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="reset-demo-title" initial={{ opacity: 0, y: 12, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} onClick={event => event.stopPropagation()}>
            <span className="confirm-icon"><RotateCcw size={18}/></span>
            <h2 id="reset-demo-title">Reset local demo data?</h2>
            <p>This will restore the default products and suppliers and clear demo orders, customer profiles, and stock movement history in this browser.</p>
            <div className="modal-actions">
              <button className="cancel-button" onClick={() => setResetConfirmOpen(false)}>Cancel</button>
              <button className="delete-confirm-button" onClick={handleResetDemoData}>Reset demo data</button>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

    </motion.div></AnimatePresence>
  );
}

export default App;
