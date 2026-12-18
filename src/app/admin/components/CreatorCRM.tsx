"use client";

import React, { useEffect, useState } from "react";
import { collection, onSnapshot, query, where, orderBy } from "firebase/firestore";
import { firestore } from "../../../utils/firebase";
import { ArrowRight, ChevronRight, ShoppingBag, Download, IndianRupee, Tag } from "lucide-react";

export default function CreatorCRM() {
  const [creators, setCreators] = useState<any[]>([]);
  const [allProducts, setAllProducts] = useState<any[]>([]);
  const [allTransactions, setAllTransactions] = useState<any[]>([]);
  const [allDownloads, setAllDownloads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // States for Drill-down selections
  const [selectedCreator, setSelectedCreator] = useState<any | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);

  // Setup real-time listeners for creators, products, and transactions
  useEffect(() => {
    setLoading(true);

    // 1. Listen to creators
    const creatorsQuery = query(collection(firestore, "users"), where("role", "==", "creator"));
    const unsubCreators = onSnapshot(creatorsQuery, (snap) => {
      const cList: any[] = [];
      snap.forEach(d => cList.push({ uid: d.id, ...d.data() }));
      setCreators(cList);
    }, (err) => console.error("Creators listener error:", err));

    // 2. Listen to all products
    const unsubProducts = onSnapshot(collection(firestore, "products"), (snap) => {
      const pList: any[] = [];
      snap.forEach(d => {
        const data = d.data();
        const uid = data.ownerUid || data.vendorId || data.creatorUid || data.creatorId;
        pList.push({ id: d.id, _resolvedOwnerId: uid, ...data });
      });
      setAllProducts(pList);
    }, (err) => console.error("Products listener error:", err));

    // 3. Listen to all transactions
    const unsubTransactions = onSnapshot(collection(firestore, "transactions"), (snap) => {
      const tList: any[] = [];
      snap.forEach((d) => {
        const data = d.data();
        const amt = Number(data.amount) || 0;
        const pid = String(data.paymentId || "");
        if (amt > 0 && !pid.startsWith("FREE_")) {
          tList.push({ id: d.id, ...data });
        }
      });
      setAllTransactions(tList);
      setLoading(false);
    }, (err) => {
      console.error("Transactions listener error:", err);
      setLoading(false);
    });

    // 4. Listen to all download logs
    const unsubDownloads = onSnapshot(collection(firestore, "downloadLogs"), (snap) => {
      const dList: any[] = [];
      snap.forEach(d => {
        const data = d.data();
        let ts = data.timestamp;
        if (ts && typeof ts.toMillis === "function") ts = ts.toMillis();
        else if (ts && typeof ts === "object" && ts.seconds) ts = ts.seconds * 1000;
        else ts = Number(ts) || Date.now();
        dList.push({ id: d.id, ...data, timestamp: ts });
      });
      setAllDownloads(dList);
    }, (err) => console.error("Downloads listener error:", err));

    return () => {
      unsubCreators();
      unsubProducts();
      unsubTransactions();
      unsubDownloads();
    };
  }, []);

  // Compute stats dynamically on every render
  const creatorsWithCounts = creators.map(c => {
    const productCount = allProducts.filter(p => p._resolvedOwnerId === c.uid).length;
    return { ...c, productCount };
  });

  const creatorProducts = selectedCreator ? allProducts
    .filter(p => p._resolvedOwnerId === selectedCreator.uid)
    .map(p => {
      const pTx = allTransactions.filter(tx => 
        tx.itemId === p.id ||
        tx.productId === p.id ||
        tx.itemTitle === p.Title || 
        (tx.title && tx.title === p.Title)
      );
      const pDls = allDownloads.filter(dl => dl.resourceId === p.id);
      const revenue = pTx.reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);
      return {
        ...p,
        salesCount: pTx.length,
        totalRevenue: revenue,
        orders: pTx,
        downloadsCount: pDls.length,
        downloads: pDls
      };
    }) : [];

  const productOrders: any[] = selectedProduct ? (
    (creatorProducts.find(p => p.id === selectedProduct.id)?.orders || [])
      .sort((a: any, b: any) => (b.timestamp || 0) - (a.timestamp || 0))
  ) : [];

  const productDownloads = selectedProduct ? (
    (creatorProducts.find(p => p.id === selectedProduct.id)?.downloads || [])
      .sort((a: any, b: any) => (b.timestamp || 0) - (a.timestamp || 0))
  ) : [];

  const liveCreator = selectedCreator 
    ? creatorsWithCounts.find(c => c.uid === selectedCreator.uid) || selectedCreator
    : null;

  const liveProduct = selectedProduct 
    ? creatorProducts.find(p => p.id === selectedProduct.id) || selectedProduct
    : null;

  const handleCreatorClick = (creator: any) => {
    setSelectedCreator(creator);
    setSelectedProduct(null); // Reset product selection
  };

  const handleProductClick = (product: any) => {
    setSelectedProduct(product);
  };

  if (loading && !selectedCreator) {
    return (
      <div className="space-y-4">
        <div className="h-12 rounded-xl bg-[#19191b] border border-white/[0.08] skeleton-shimmer" />
        <div className="h-64 rounded-xl bg-[#19191b] border border-white/[0.08] skeleton-shimmer" />
      </div>
    );
  }

  return (
    <div className="space-y-6 text-[#ededed]">
      {/* Breadcrumb Navigation */}
      <div className="flex items-center gap-2 text-xs text-[#85858b] bg-[#19191b] px-4 py-3 rounded-xl border border-white/[0.08]">
        <button
          onClick={() => {
            setSelectedCreator(null);
            setSelectedProduct(null);
          }}
          className={`transition-colors ${!selectedCreator ? "text-[#ededed] font-medium" : "hover:text-[#ededed]"}`}
        >
          Creators directory
        </button>
        {selectedCreator && (
          <>
            <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            <button
              onClick={() => setSelectedProduct(null)}
              className={`transition-colors ${!selectedProduct ? "text-[#ededed] font-medium" : "hover:text-[#ededed]"}`}
            >
              {liveCreator?.username || liveCreator?.name || "Creator"}
            </button>
          </>
        )}
        {selectedProduct && (
          <>
            <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span className="text-[#ededed] font-medium truncate">{liveProduct?.Title}</span>
          </>
        )}
      </div>

      {/* LEVEL 1: ALL CREATORS */}
      {!selectedCreator && (
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
            <h3 className="text-sm font-medium text-[#ededed]">Verified creators</h3>
            <span className="font-mono text-xs text-[#85858b] tabular-nums">{creatorsWithCounts.length} creators</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-[#0f0f10] text-[#85858b] border-b border-white/[0.08]">
                <tr>
                  <th className="px-5 py-3 font-medium">Creator</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Products</th>
                  <th className="px-5 py-3 font-medium">Joined</th>
                  <th className="px-5 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {creatorsWithCounts.map((c) => (
                  <tr
                    key={c.uid}
                    className="hover:bg-white/[0.02] transition-colors cursor-pointer group"
                    onClick={() => handleCreatorClick(c)}
                  >
                    <td className="px-5 py-3.5 flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-[#232325] text-[#ededed] flex items-center justify-center font-medium text-xs border border-white/[0.08]">
                        {(c.username || c.name || "U").substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-medium text-[#ededed]">{c.username || c.name || "Unnamed"}</div>
                        <div className="text-[11px] text-[#85858b]">{c.email}</div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      {c.isCreatorApproved ? (
                        <span className="px-2 py-0.5 rounded font-mono text-[11px] bg-[#4cc38a]/10 text-[#4cc38a] border border-[#4cc38a]/25">
                          Approved
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded font-mono text-[11px] bg-[#e5a93c]/10 text-[#e5a93c] border border-[#e5a93c]/25">
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[#a1a1a6] tabular-nums">{c.productCount}</td>
                    <td className="px-5 py-3.5 font-mono text-[#85858b] tabular-nums">
                      {c.createdAt ? new Date(c.createdAt).toLocaleDateString() : "Unknown"}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button className="text-[#a1a1a6] group-hover:text-[#ededed] text-xs font-medium inline-flex items-center gap-1 transition-colors">
                        <span>View</span>
                        <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* LEVEL 2: CREATOR DETAIL & PRODUCT LIST */}
      {selectedCreator && !selectedProduct && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
          <div className="lg:col-span-1">
            <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-6 text-center">
              <div className="w-16 h-16 mx-auto rounded-full bg-[#232325] border border-white/[0.08] text-[#ededed] flex items-center justify-center text-lg font-medium mb-3">
                {(liveCreator?.username || liveCreator?.name || "U").substring(0, 2).toUpperCase()}
              </div>
              <h2 className="text-base font-medium text-[#ededed]">{liveCreator?.username || liveCreator?.name}</h2>
              <p className="text-xs text-[#85858b] mb-5">{liveCreator?.email}</p>

              <div className="grid grid-cols-2 gap-2.5 text-left mb-5">
                <div className="bg-[#141415] p-3 rounded-lg border border-white/[0.06]">
                  <div className="text-[11px] text-[#85858b]">Sales</div>
                  <div className="text-base font-medium text-[#ededed] font-mono tabular-nums mt-0.5">
                    {creatorProducts.reduce((sum, p) => sum + p.salesCount, 0)}
                  </div>
                </div>
                <div className="bg-[#141415] p-3 rounded-lg border border-white/[0.06]">
                  <div className="text-[11px] text-[#85858b]">Revenue</div>
                  <div className="text-base font-medium text-[#4cc38a] font-mono tabular-nums mt-0.5">
                    ₹{creatorProducts.reduce((sum, p) => sum + p.totalRevenue, 0).toLocaleString()}
                  </div>
                </div>
              </div>

              <a
                href={`mailto:${liveCreator?.email}`}
                className="flex items-center justify-center w-full h-9 bg-[#232325] hover:bg-[#2c2c30] text-[#ededed] text-xs font-medium rounded-lg transition-colors border border-white/[0.08]"
              >
                Contact creator
              </a>
            </div>
          </div>

          <div className="lg:col-span-3">
            <div className="bg-[#19191b] border border-white/[0.08] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-white/[0.08] flex justify-between items-center">
                <h3 className="text-sm font-medium text-[#ededed]">Products ({creatorProducts.length})</h3>
                <span className="text-xs text-[#85858b]">Select a product to view orders</span>
              </div>
              {loading ? (
                <div className="p-10 text-center text-xs text-[#85858b]">Loading products...</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs whitespace-nowrap">
                    <thead className="bg-[#0f0f10] text-[#85858b] border-b border-white/[0.08]">
                      <tr>
                        <th className="px-5 py-3 font-medium">Product</th>
                        <th className="px-5 py-3 font-medium">Price</th>
                        <th className="px-5 py-3 font-medium">Orders</th>
                        <th className="px-5 py-3 font-medium">Downloads</th>
                        <th className="px-5 py-3 font-medium">Revenue</th>
                        <th className="px-5 py-3 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {creatorProducts.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-5 py-10 text-center text-[#85858b]">
                            No products listed by this creator.
                          </td>
                        </tr>
                      )}
                      {creatorProducts.map((p) => (
                        <tr
                          key={p.id}
                          className="hover:bg-white/[0.02] transition-colors cursor-pointer group"
                          onClick={() => handleProductClick(p)}
                        >
                          <td className="px-5 py-3.5">
                            <div className="font-medium text-[#ededed] flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-md bg-[#141415] border border-white/[0.08] overflow-hidden shrink-0">
                                {p.ImageURL && <img src={p.ImageURL} alt="" className="w-full h-full object-cover" />}
                              </div>
                              <span className="truncate max-w-[200px]">{p.Title}</span>
                            </div>
                          </td>
                          <td className="px-5 py-3.5 font-mono text-[#a1a1a6] tabular-nums">
                            {p.price > 0 ? `₹${p.price}` : "Free"}
                          </td>
                          <td className="px-5 py-3.5 font-mono text-[#ededed] tabular-nums">{p.salesCount}</td>
                          <td className="px-5 py-3.5 font-mono text-[#a1a1a6] tabular-nums">{p.downloadsCount || 0}</td>
                          <td className="px-5 py-3.5 font-mono font-medium text-[#4cc38a] tabular-nums">
                            ₹{p.totalRevenue.toLocaleString()}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <button className="text-[#a1a1a6] group-hover:text-[#ededed] text-xs font-medium inline-flex items-center gap-1 transition-colors">
                              <span>Orders</span>
                              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* LEVEL 3: PRODUCT DETAILS & CUSTOMER ORDERS */}
      {selectedProduct && (
        <div className="space-y-6">
          <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="w-28 aspect-video rounded-lg bg-[#141415] overflow-hidden border border-white/[0.08] shrink-0">
              {liveProduct?.ImageURL && <img src={liveProduct.ImageURL} alt="" className="w-full h-full object-cover" />}
            </div>
            <div>
              <h2 className="text-lg font-medium text-[#ededed]">{liveProduct?.Title}</h2>
              <div className="flex flex-wrap gap-4 mt-2 text-xs text-[#a1a1a6] font-mono tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
                  {liveProduct && liveProduct.price > 0 ? `₹${liveProduct.price}` : "Free"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShoppingBag className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
                  {liveProduct?.salesCount || 0} sales
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Download className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
                  {liveProduct?.downloadsCount || 0} downloads
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#4cc38a]">
                  <IndianRupee className="w-3.5 h-3.5" strokeWidth={1.5} />
                  ₹{(liveProduct?.totalRevenue || 0).toLocaleString()} revenue
                </span>
              </div>
            </div>
          </div>

          <div className="bg-[#19191b] border border-white/[0.08] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08]">
              <h3 className="text-sm font-medium text-[#ededed]">Customer orders ({productOrders.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead className="bg-[#0f0f10] text-[#85858b] border-b border-white/[0.08]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Order ID</th>
                    <th className="px-5 py-3 font-medium">Customer</th>
                    <th className="px-5 py-3 font-medium">Amount</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {productOrders.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-[#85858b]">
                        No orders found for this product.
                      </td>
                    </tr>
                  )}
                  {productOrders.map((order, idx) => (
                    <tr key={order.id || idx} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-5 py-3.5 font-mono text-[11px] text-[#85858b]">
                        {order.paymentId || order.id || "N/A"}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-[#ededed]">{order.name || "Customer"}</div>
                        <div className="text-[11px] text-[#85858b]">{order.email || "No email"}</div>
                      </td>
                      <td className="px-5 py-3.5 font-mono font-medium text-[#4cc38a] tabular-nums">
                        {order.currency === "USD" ? "$" : "₹"}
                        {order.amount}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[11px] border ${
                            order.status?.toLowerCase().includes("success") ||
                            order.status?.toLowerCase().includes("paid")
                              ? "bg-[#4cc38a]/10 text-[#4cc38a] border-[#4cc38a]/25"
                              : "bg-[#e5a93c]/10 text-[#e5a93c] border-[#e5a93c]/25"
                          }`}
                        >
                          {order.status || "Success"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[#85858b] tabular-nums">
                        {order.timestamp ? new Date(order.timestamp).toLocaleString() : "Unknown"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-[#19191b] border border-white/[0.08] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08]">
              <h3 className="text-sm font-medium text-[#ededed]">Download history ({productDownloads.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead className="bg-[#0f0f10] text-[#85858b] border-b border-white/[0.08]">
                  <tr>
                    <th className="px-5 py-3 font-medium">User</th>
                    <th className="px-5 py-3 font-medium">Version</th>
                    <th className="px-5 py-3 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {productDownloads.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-5 py-10 text-center text-[#85858b]">
                        No download logs found for this product.
                      </td>
                    </tr>
                  )}
                  {productDownloads.map((dl: any, idx: number) => (
                    <tr key={dl.id || idx} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-[#ededed]">{dl.email || "Anonymous"}</div>
                        <div className="font-mono text-[11px] text-[#85858b]">{dl.uid}</div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="px-2 py-0.5 rounded font-mono text-[11px] bg-[#141415] text-[#a1a1a6] border border-white/[0.08]">
                          {dl.versionName || "Latest"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[#85858b] tabular-nums">
                        {dl.timestamp ? new Date(dl.timestamp).toLocaleString() : "Unknown"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
