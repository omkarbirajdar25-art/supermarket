import { appConfig } from "../config/appConfig";
import { apiEndpoints } from "../config/apiEndpoints";
import { seedProducts } from "../data/products";
import { apiRequest } from "./apiClient";
import { stockService } from "./stockService";

const STORAGE_KEY = "supermart.customer.orders.v1";
const PRODUCTS_STORAGE_KEY = "supermart.seed.products.v1";

function readSeedOrders() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function writeSeedOrders(orders) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
}

function readSeedProducts() {
  try {
    const saved = localStorage.getItem(PRODUCTS_STORAGE_KEY);
    return saved ? JSON.parse(saved) : seedProducts;
  } catch {
    return seedProducts;
  }
}

function writeSeedProducts(products) {
  localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(products));
}

function todayIsoDate() {
  return new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function formattedNow() {
  return new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function applyStockAdjustment(items, direction, note) {
  const products = readSeedProducts();
  const qtyById = new Map();
  items.forEach(item => {
    const key = String(item.id);
    qtyById.set(key, (qtyById.get(key) || 0) + (Number(item.quantity) || 0));
  });

  if (direction === "out") {
    for (const [id, qty] of qtyById.entries()) {
      const product = products.find(p => String(p.id) === id);
      if (!product || Number(product.quantity) < qty) {
        throw new Error(`${product?.name || "An item"} no longer has enough stock. Please update your basket.`);
      }
    }
  }

  const updatedProducts = products.map(product => {
    const delta = qtyById.get(String(product.id));
    if (!delta) return product;
    const nextQty = direction === "out"
      ? Math.max(0, Number(product.quantity) - delta)
      : Number(product.quantity) + delta;
    return { ...product, quantity: nextQty };
  });

  writeSeedProducts(updatedProducts);

  const dateValue = todayIsoDate();
  const date = formattedNow();
  stockService.recordMany(
    items
      .filter(item => Number(item.quantity) > 0)
      .map(item => ({
        name: item.name,
        direction,
        quantity: Number(item.quantity),
        dateValue,
        date,
        note,
      }))
  );
}

export const orderService = {
  async list() {
    if (!appConfig.useSeedData) return apiRequest(apiEndpoints.orders.collection);
    return readSeedOrders();
  },
  async create(order) {
    if (!appConfig.useSeedData) {
      const result = await apiRequest(apiEndpoints.orders.collection, { method: "POST", body: order });
      const created = result?.order || result;
      if (!created || typeof created !== "object" || !created.id) {
        throw new Error("The orders API must return the created order with its id.");
      }
      return created;
    }
    const orderId = `SM-${Date.now().toString().slice(-8)}`;
    const items = Array.isArray(order.items) ? order.items : [];
    if (items.length) {
      applyStockAdjustment(items, "out", `Order ${orderId}`);
    }
    const created = {
      ...order,
      id: orderId,
      date: new Date().toISOString(),
      status: "Confirmed",
      demo: true,
    };
    writeSeedOrders([created, ...readSeedOrders()]);
    return created;
  },
  async update(id, changes) {
    if (!appConfig.useSeedData) return apiRequest(apiEndpoints.orders.item(id), { method: "PATCH", body: changes });
    const orders = readSeedOrders();
    const existing = orders.find(order => String(order.id) === String(id));
    if (!existing) throw new Error("Order not found.");

    const previousStatus = existing.status || "Confirmed";
    const nextStatus = changes.status ?? previousStatus;
    const items = Array.isArray(existing.items) ? existing.items : [];

    if (items.length && previousStatus !== nextStatus) {
      if (previousStatus !== "Cancelled" && nextStatus === "Cancelled") {
        applyStockAdjustment(items, "in", `Order ${existing.id} cancelled`);
      } else if (previousStatus === "Cancelled" && nextStatus !== "Cancelled") {
        applyStockAdjustment(items, "out", `Order ${existing.id} reopened`);
      }
    }

    const updated = orders.map(order => String(order.id) === String(id) ? { ...order, ...changes } : order);
    writeSeedOrders(updated);
    return updated.find(order => String(order.id) === String(id));
  },
};
