import { motion } from "motion/react";
import { ArrowLeftRight, TrendingUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const chartColors = ["#087F5B", "#14B8A6", "#F4B740", "#818CF8", "#FB923C", "#38BDF8"];
const chartVariants = { hidden: {}, visible: { transition: { staggerChildren: 0.07 } } };
const cardVariants = { hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0, transition: { duration: 0.38 } } };
const tooltipStyle = { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--text)" };

function InventoryAnalytics({ categorySummary, movements, orders = [] }) {
  const categoryData = categorySummary.map(item => ({ name: item.name, stock: item.units, products: item.count, value: item.value }));
  const movementByDate = movements.reduce((rows, movement) => {
    const label = movement.dateValue || movement.date.split(",")[0];
    const entry = rows.find(row => row.date === label) || { date: label, received: 0, dispatched: 0 };
    entry[movement.direction === "in" ? "received" : "dispatched"] += movement.quantity;
    if (!rows.includes(entry)) rows.push(entry);
    return rows;
  }, []).slice(-7);

  const salesByDate = orders
    .filter(order => order.status !== "Cancelled")
    .reduce((rows, order) => {
      const label = order.date ? new Date(order.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "Recent";
      const entry = rows.find(row => row.date === label) || { date: label, revenue: 0, orders: 0 };
      entry.revenue += Number(order.total) || 0;
      entry.orders += 1;
      if (!rows.includes(entry)) rows.push(entry);
      return rows;
    }, [])
    .slice(-7);

  return (
    <motion.section className="analytics-grid" variants={chartVariants} initial="hidden" animate="visible">
      <motion.article className="analytics-card" variants={cardVariants}>
        <div className="analytics-heading"><div><span className="section-eyebrow">INVENTORY OVERVIEW</span><h2>Units by category</h2></div><span className="chart-caption">Current stock</span></div>
        <div className="chart-frame"><ResponsiveContainer width="100%" height="100%"><BarChart data={categoryData} margin={{ top: 8, right: 5, left: -20, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)"/><XAxis dataKey="name" tick={{ fill: "var(--chart-text)", fontSize: 10 }} axisLine={false} tickLine={false}/><YAxis allowDecimals={false} tick={{ fill: "var(--chart-text)", fontSize: 10 }} axisLine={false} tickLine={false}/><Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--hover-surface)" }}/><Bar dataKey="stock" name="Units in stock" fill="var(--primary)" radius={[6, 6, 0, 0]} isAnimationActive/></BarChart></ResponsiveContainer></div>
      </motion.article>

      <motion.article className="analytics-card distribution-card" variants={cardVariants}>
        <div className="analytics-heading"><div><span className="section-eyebrow">PRODUCT MIX</span><h2>Categories</h2></div></div>
        {categoryData.length ? <div className="chart-frame donut-frame"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={categoryData} dataKey="products" nameKey="name" innerRadius="58%" outerRadius="82%" paddingAngle={3} isAnimationActive>{categoryData.map((item, index) => <Cell key={item.name} fill={chartColors[index % chartColors.length]}/>)}</Pie><Tooltip contentStyle={tooltipStyle}/><Legend iconType="circle" iconSize={7} wrapperStyle={{ color: "var(--chart-text)", fontSize: 10 }}/></PieChart></ResponsiveContainer></div> : <div className="chart-empty">Add products to see category distribution.</div>}
      </motion.article>

      <motion.article className="analytics-card" variants={cardVariants}>
        <div className="analytics-heading"><div><span className="section-eyebrow">SALES ANALYTICS</span><h2>Revenue by day</h2></div><span className="chart-caption">Active orders</span></div>
        {salesByDate.length ? (
          <div className="chart-frame">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={salesByDate} margin={{ top: 10, right: 6, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
                <XAxis dataKey="date" tick={{ fill: "var(--chart-text)", fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: "var(--chart-text)", fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(value, name) => [name === "Revenue (₹)" ? `₹${Number(value).toLocaleString("en-IN")}` : value, name]} />
                <Legend iconType="circle" iconSize={7} wrapperStyle={{ color: "var(--chart-text)", fontSize: 10 }} />
                <Bar dataKey="revenue" name="Revenue (₹)" fill="#087F5B" radius={[6, 6, 0, 0]} isAnimationActive />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="chart-empty">
            <span className="empty-icon"><TrendingUp size={22} /></span>
            <strong>No sales recorded yet</strong>
            <span>Customer orders placed in the storefront will chart here.</span>
          </div>
        )}
      </motion.article>

      <motion.article className="analytics-card" variants={cardVariants}>
        <div className="analytics-heading"><div><span className="section-eyebrow">STOCK MOVEMENT</span><h2>Recent adjustments</h2></div><span className="chart-caption">Persisted activity</span></div>
        {movementByDate.length ? <div className="chart-frame"><ResponsiveContainer width="100%" height="100%"><BarChart data={movementByDate} margin={{ top: 10, right: 6, left: -20, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)"/><XAxis dataKey="date" tick={{ fill: "var(--chart-text)", fontSize: 9 }} axisLine={false} tickLine={false}/><YAxis allowDecimals={false} tick={{ fill: "var(--chart-text)", fontSize: 10 }} axisLine={false} tickLine={false}/><Tooltip contentStyle={tooltipStyle}/><Legend iconType="circle" iconSize={7} wrapperStyle={{ color: "var(--chart-text)", fontSize: 10 }}/><Bar dataKey="received" name="Received" fill="#14B87A" radius={[5, 5, 0, 0]} isAnimationActive/><Bar dataKey="dispatched" name="Dispatched" fill="#F18A63" radius={[5, 5, 0, 0]} isAnimationActive/></BarChart></ResponsiveContainer></div> : <div className="chart-empty"><span className="empty-icon"><ArrowLeftRight size={22}/></span><strong>No stock movements yet</strong><span>Record an adjustment or place an order to see it here.</span></div>}
      </motion.article>
    </motion.section>
  );
}

export default InventoryAnalytics;
