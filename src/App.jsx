
import { useEffect, useMemo, useState } from "react";
import { appConfig } from "./config/appConfig";
import { signIn, signOut } from "./services/authService";
import { productService } from "./services/productService";
import { supplierService } from "./services/supplierService";
import "./App.css";

const menuItems = [
  { name: "Dashboard", icon: "▦" },
  { name: "Products", icon: "▣" },
  { name: "Stock Management", icon: "⇄" },
  { name: "Suppliers", icon: "♧" },
  { name: "Reports", icon: "▤" }
];

function routeForPath(pathname) {
  if (pathname === "/") return "landing";
  if (pathname === "/login") return "login";
  if (pathname === "/dashboard") return "dashboard";
  return "not-found";
}

function App() {
  const [screen, setScreen] = useState(() => routeForPath(window.location.pathname) === "dashboard" ? "login" : routeForPath(window.location.pathname));
  const [authenticated, setAuthenticated] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [products, setProducts] = useState([]);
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
  const [editingId, setEditingId] = useState(null);
  const [mobileMenu, setMobileMenu] = useState(false);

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

  function navigate(path) {
    if (path === "/dashboard") {
      setProductsLoaded(false);
      setProductsError("");
    }
    window.history.pushState({}, "", path);
    setScreen(routeForPath(path));
  }

  useEffect(() => {
    function handlePopState() {
      const route = routeForPath(window.location.pathname);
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
      window.history.replaceState({}, "", "/login");
    }
  }, [authenticated]);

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
    return products.filter(product => {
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
  }, [products, search, category, stockFilter, activePage]);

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

  async function deleteProduct(id) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this product?"
    );

    if (!confirmed) return;
    setProductsError("");
    try {
      await productService.remove(id);
      setProducts(previous => previous.filter(product => product.id !== id));
    } catch (error) {
      setProductsError(error.message);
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
    setLoginLoading(true);
    try {
      await signIn(email, password);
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

  if (screen === "landing") {
    return (
      <div className="landing-page">
        <header className="landing-nav">
          <a className="landing-brand" href="#home"><span className="brand-mark">S</span> SuperMart</a>
          <nav aria-label="Main navigation"><a href="#features">Features</a><a href="#about">About</a></nav>
          <button className="landing-login" onClick={() => navigate("/login")}>Sign in <span aria-hidden="true">→</span></button>
        </header>
        <main id="home">
          <section className="landing-hero">
            <div className="hero-copy">
              <span className="eyebrow"><span className="eyebrow-dot" /> YOUR STORE, IN SYNC</span>
              <h1>Run your store.<br /><span>Know your stock.</span></h1>
              <p className="hero-description">A clearer way to manage the everyday. Keep products, stock levels, and store activity organized in one simple place.</p>
              <div className="hero-actions"><button className="primary-cta" onClick={() => navigate("/login")}>Open your dashboard <span aria-hidden="true">→</span></button><a className="secondary-cta" href="#features">Explore features <span aria-hidden="true">↓</span></a></div>
              <div className="hero-note"><span className="note-check">✓</span> A calm, clear view of your inventory</div>
            </div>
            <div className="hero-art" aria-label="Illustration of a grocery basket">
              <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
              <div className="art-sticker sticker-top">FRESH<br />DAILY</div>
              <div className="art-plant plant-left">✳</div><div className="art-plant plant-right">✽</div>
              <div className="produce-card"><span>THIS WEEK</span><strong>In good<br />supply.</strong><div className="produce-bars"><i /><i /><i /><i /><i /><i /><i /></div></div>
              <div className="grocery-basket"><div className="basket-produce"><span className="produce apple">●</span><span className="produce orange">●</span><span className="produce pear">●</span><span className="produce leafy">✿</span><span className="produce carrot">◢</span><span className="produce bread">▰</span></div><div className="basket-lines"><i /><i /><i /><i /><i /><i /></div><div className="basket-base" /></div>
              <div className="art-caption"><span className="caption-line" /> A little more order, every day</div>
            </div>
          </section>
          <section id="features" className="feature-strip"><div><span className="feature-number">01</span><h3>See the whole picture</h3><p>At-a-glance stock and inventory value.</p></div><div><span className="feature-number">02</span><h3>Find what you need</h3><p>Search and filter your product list.</p></div><div><span className="feature-number">03</span><h3>Stay a step ahead</h3><p>Spot low stock before it slows you down.</p></div></section>
          <section id="about" className="landing-footer"><span>SUPERMART INVENTORY</span><span>Made for the everyday rhythm of your store.</span><button onClick={() => navigate("/login")}>Sign in to continue →</button></section>
        </main>
      </div>
    );
  }

  if (screen === "login") {
    return (
      <main className="login-page">
        <section className="login-aside"><button className="login-back" onClick={() => navigate("/")}>← <span>Back to home</span></button><a className="landing-brand" href="/"><span className="brand-mark">S</span> SuperMart</a><div className="login-aside-copy"><span className="eyebrow"><span className="eyebrow-dot" /> STORE MANAGEMENT</span><h1>Good to see<br />you <span>again.</span></h1><p>Sign in to pick up where your store left off.</p></div><div className="aside-bottom">A clearer day starts with a clearer view.</div></section>
        <section className="login-main"><div className="login-card"><span className="login-kicker">WELCOME BACK</span><h2>Sign in to SuperMart</h2><p className="login-intro">Use your account details to continue.</p>
          <form onSubmit={handleLogin} className="login-form"><label htmlFor="login-email">Email address</label><input id="login-email" type="email" autoComplete="username" placeholder="you@yourstore.com" value={email} onChange={e => setEmail(e.target.value)} required /><label htmlFor="login-password">Password</label><input id="login-password" type="password" autoComplete="current-password" placeholder="Enter your password" value={password} onChange={e => setPassword(e.target.value)} required />{loginError && <p className="login-error" role="alert">{loginError}</p>}<button className="login-submit" type="submit" disabled={loginLoading}>{loginLoading ? "Signing in…" : "Sign in"}<span aria-hidden="true">→</span></button></form>
          {appConfig.useSeedData ? <div className="demo-credentials"><span className="demo-label">LOCAL DEMO LOGIN</span><p><span>Email</span><code>admin@supermart.com</code></p><p><span>Password</span><code>Admin@123</code></p></div> : <p className="backend-login-note">Sign in using an account configured by your backend.</p>}
          <button className="login-home-link" onClick={() => navigate("/")}>← Back to welcome page</button>
        </div><div className="login-copyright">SUPERMART INVENTORY <span>·</span> SIMPLE TOOLS FOR YOUR STORE</div></section>
      </main>
    );
  }

  if (screen === "not-found") {
    return <main className="not-found-page"><div className="not-found-card"><span className="not-found-code">404</span><span className="eyebrow"><span className="eyebrow-dot" /> WRONG AISLE?</span><h1>This page isn’t on our shelves.</h1><p>The address may be mistyped, or the page may have moved. Let’s get you back to the store.</p><div className="not-found-actions"><button className="primary-cta" onClick={() => navigate("/")}>Go to homepage <span aria-hidden="true">→</span></button><button className="secondary-cta" onClick={() => window.history.back()}>Go back <span aria-hidden="true">←</span></button></div></div></main>;
  }

  return (
    <div className="app-layout">

      {/* SIDEBAR */}
      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand">
          <span className="brand-icon">🛒</span>
          <span>SuperMart</span>
        </div>

        <p className="menu-heading">MAIN MENU</p>

        <nav className="navigation">
          {menuItems.map(item => (
            <button
              key={item.name}
              aria-current={activePage === item.name ? "page" : undefined}
              className={`nav-item ${
                activePage === item.name ? "active" : ""
              }`}
              onClick={() => handleNavigation(item.name)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.name}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <strong>Inventory System</strong>
          <span>Version 3.0</span>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="main-content">

        {/* TOP HEADER */}
        <header className="top-header">
          <div className="header-left">
            <button
              className="menu-toggle"
              onClick={() => setMobileMenu(!mobileMenu)}
            >
              ☰
            </button>

            <div>
              <h1>{activePage}</h1>
              <p>Welcome to SuperMart Management System</p>
            </div>
          </div>

          <button className="admin-profile" onClick={handleSignOut} title="Sign out">
            <span>👤</span>
            <span>Admin · Sign out</span>
            <span className="profile-arrow">⌄</span>
          </button>
        </header>

        {screen === "dashboard" && authenticated && !productsLoaded && !productsError && <div className="data-notice" role="status"><span className="loading-dot" /> Loading products…</div>}
        {productsError && <div className="data-error" role="alert"><span>{productsError}</span><button onClick={() => { setProductsLoaded(false); setProductsError(""); setProductsRevision(value => value + 1); }}>Retry</button></div>}

        {activePage === "Dashboard" || activePage === "Products" || activePage === "Stock Management" ? (
          <>
            {/* STATISTICS CARDS */}
            <section className="stats-grid">

              <div className="stat-card">
                <div className="stat-top">
                  <span className="stat-icon purple">▣</span>
                  <span className="stat-label">Total Products</span>
                </div>
                <h2>{products.length}</h2>
                <p>Products registered</p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span className="stat-icon blue">▤</span>
                  <span className="stat-label">Total Stock Units</span>
                </div>
                <h2>{totalStock.toLocaleString("en-IN")}</h2>
                <p>Available quantity</p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span className="stat-icon orange">⚠</span>
                  <span className="stat-label">Low Stock Items</span>
                </div>
                <h2>{lowStock}</h2>
                <p>Needs restocking</p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span className="stat-icon green">₹</span>
                  <span className="stat-label">Inventory Value</span>
                </div>
                <h2>
                  ₹{inventoryValue.toLocaleString("en-IN")}
                </h2>
                <p>Based on purchase price</p>
              </div>

            </section>

            {/* PRODUCT SECTION */}
            <section className="product-section">

              <div className="section-header">
                <div>
                  <h2>{activePage === "Stock Management" ? "Stock Management" : "Product Management"}</h2>
                  <p>{activePage === "Stock Management" ? "Review items that need restocking" : "Manage your supermarket products"}</p>
                </div>

                <button className="add-button" onClick={openAddModal}>
                  <span>＋</span> Add Product
                </button>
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
            <div className="section-header"><div><h2>Suppliers</h2><p>Keep track of the partners who keep your shelves stocked.</p></div><span className="supplier-count">{suppliers.length} suppliers</span></div>
            {suppliersError && <div className="data-error" role="alert"><span>{suppliersError}</span><button onClick={() => { setSuppliersError(""); setSuppliersRevision(value => value + 1); }}>Retry</button></div>}
            {!suppliersLoaded && !suppliersError ? <div className="data-notice" role="status"><span className="loading-dot" /> Loading suppliers…</div> : suppliers.length === 0 ? <div className="report-empty">No suppliers found.</div> : <div className="supplier-grid">{suppliers.map(supplier => <article className="supplier-card" key={supplier.id}><div className="supplier-card-top"><span className="supplier-avatar">{supplier.name.slice(0, 1)}</span><span className="supplier-status">{supplier.status || "Active"}</span></div><h3>{supplier.name}</h3><p className="supplier-category">{supplier.category}</p><div className="supplier-detail"><span>CONTACT</span><strong>{supplier.contact}</strong></div><a href={`mailto:${supplier.email}`}>{supplier.email}</a><a href={`tel:${supplier.phone.replaceAll(" ", "")}`}>{supplier.phone}</a></article>)}</div>}
          </section>
        ) : activePage === "Reports" ? (
          <section className="product-section reports-section">
            <div className="section-header"><div><h2>Inventory Reports</h2><p>A quick breakdown of your current product mix and stock value.</p></div><span className="report-date">CURRENT INVENTORY</span></div>
            {!productsLoaded && !productsError ? <div className="data-notice" role="status"><span className="loading-dot" /> Preparing report…</div> : products.length === 0 ? <div className="report-empty">There’s no inventory data to report yet. Add products to see a breakdown.</div> : <><div className="report-summary"><div><span>PRODUCTS</span><strong>{products.length}</strong></div><div><span>STOCK UNITS</span><strong>{totalStock.toLocaleString("en-IN")}</strong></div><div><span>LOW STOCK</span><strong>{lowStock}</strong></div><div><span>INVENTORY VALUE</span><strong>₹{inventoryValue.toLocaleString("en-IN")}</strong></div></div><h3 className="report-table-title">By category</h3><div className="table-container"><table><thead><tr><th>Category</th><th>Products</th><th>Units in stock</th><th>Inventory value</th></tr></thead><tbody>{categorySummary.map(item => <tr key={item.name}><td className="product-name">{item.name}</td><td>{item.count}</td><td>{item.units.toLocaleString("en-IN")}</td><td>₹{item.value.toLocaleString("en-IN")}</td></tr>)}</tbody></table></div></>}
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

      </main>

      {/* ADD / EDIT PRODUCT MODAL */}
      {showModal && (
        <div className="modal-overlay">
          <div className="product-modal">

            <div className="modal-header">
              <div>
                <h2>
                  {editingId !== null ? "Edit Product" : "Add New Product"}
                </h2>
                <p>Enter your product information below.</p>
              </div>

              <button
                className="close-button"
                onClick={() => setShowModal(false)}
              >
                ×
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

          </div>
        </div>
      )}

    </div>
  );
}

export default App;
