"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  ArrowDownToLine,
  ArrowUpFromLine,
  SlidersHorizontal,
  Download,
  AlertTriangle,
  Package,
  Warehouse as WarehouseIcon,
  TrendingDown,
  TrendingUp,
  Settings2,
  Save,
} from "lucide-react";
import { api } from "@/components/hooks";
import { PageHeader, Card, Modal, Badge, Field, Spinner, EmptyState, StatCard, Tabs } from "@/components/ui";
import DataTable, { Column } from "@/components/DataTable";
import LocationPicker from "@/components/LocationPicker";
import { useToast } from "@/components/Toast";
import { fmtMoney, fmtNum, fmtWeight, fmtVolume } from "@/lib/format";
import { formatJalaliDateTime } from "@/lib/jalali";
import type { InventoryItem, InventoryTransaction } from "@/lib/types";

const TX_TYPES = [
  { id: "in", label: "ورود کالا", icon: ArrowDownToLine },
  { id: "supply", label: "تأمین جدید", icon: Package },
  { id: "out", label: "خروج کالا", icon: ArrowUpFromLine },
  { id: "adjust", label: "اصلاح موجودی", icon: SlidersHorizontal },
];

export default function WarehousePage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [txs, setTxs] = useState<InventoryTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("inventory");
  const [tx, setTx] = useState<any>(null);
  const [txForm, setTxForm] = useState({ type: "in", qty: "", note: "" });
  const [saving, setSaving] = useState(false);
  const [warehouse, setWarehouse] = useState<any>(null);
  const [whModal, setWhModal] = useState(false);
  const [whForm, setWhForm] = useState<any>({});
  const [whSaving, setWhSaving] = useState(false);
  const toast = useToast();

  const load = async () => {
    try {
      const [inv, txsData, whs] = await Promise.all([
        api("/api/inventory"),
        api("/api/inventory/transactions?limit=200"),
        api("/api/warehouses"),
      ]);
      setItems(inv);
      setTxs(txsData);
      setWarehouse(whs[0] || null);
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openWh = () => {
    setWhForm({
      code: warehouse?.code || "WH-01",
      name: warehouse?.name || "",
      address: warehouse?.address || "",
      manager: warehouse?.manager || "",
      phone: warehouse?.phone || "",
      lat: warehouse?.lat || 35.7219,
      lng: warehouse?.lng || 51.3347,
      is_default: warehouse?.is_default ?? true,
    });
    setWhModal(true);
  };

  const saveWh = async () => {
    if (!whForm.code || !whForm.name) return toast("کد و نام انبار الزامی است.", "error");
    setWhSaving(true);
    try {
      if (warehouse) await api(`/api/warehouses/${warehouse.id}`, { method: "PUT", body: JSON.stringify(whForm) });
      else await api("/api/warehouses", { method: "POST", body: JSON.stringify(whForm) });
      toast("اطلاعات انبار مرکزی ذخیره شد.");
      setWhModal(false);
      await load();
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setWhSaving(false);
    }
  };

  const openTx = (item: InventoryItem, type = "in") => {
    setTx(item);
    setTxForm({ type, qty: "", note: "" });
  };

  const saveTx = async () => {
    if (!tx) return;
    const qty = Number(txForm.qty);
    if (!qty) return toast("مقدار را وارد کنید.", "error");
    setSaving(true);
    try {
      await api("/api/inventory", {
        method: "POST",
        body: JSON.stringify({ productId: tx.id, type: txForm.type, qty, note: txForm.note }),
      });
      toast("تراکنش انبار ثبت شد و موجودی به‌روزرسانی شد.");
      setTx(null);
      await load();
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const totalValue = items.reduce((a, i) => a + Number(i.qty || 0) * Number(i.purchase_price || 0), 0);
  const lowCount = items.filter((i) => Number(i.available || 0) < Number(i.min_stock || 0)).length;
  const inQty = txs.filter((t) => t.tx_type === "in").reduce((a, t) => a + Number(t.qty), 0);
  const outQty = txs.filter((t) => t.tx_type === "out").reduce((a, t) => a + Number(t.qty), 0);

  const columns: Column<InventoryItem>[] = [
    {
      key: "name",
      header: "کالا",
      render: (i) => (
        <div>
          <p className="font-semibold text-ink">{i.name}</p>
          <p className="num text-[11px] text-slate-400">{i.code}</p>
        </div>
      ),
      sort: (i) => i.name,
    },
    { key: "qty", header: "موجودی", align: "center", render: (i) => fmtNum(i.qty), sort: (i) => i.qty },
    { key: "reserved", header: "رزروشده", align: "center", render: (i) => fmtNum(i.reserved_qty), sort: (i) => i.reserved_qty },
    {
      key: "available",
      header: "در دسترس",
      align: "center",
      render: (i) => (
        <span className={Number(i.available) < Number(i.min_stock) ? "font-bold text-rose-600" : "font-bold text-emerald-600"}>
          {fmtNum(i.available)}
        </span>
      ),
      sort: (i) => i.available,
    },
    { key: "min", header: "حداقل", align: "center", render: (i) => fmtNum(i.min_stock), sort: (i) => i.min_stock },
    {
      key: "value",
      header: "ارزش موجودی",
      hideOnMobile: true,
      render: (i) => fmtMoney(Number(i.qty) * Number(i.purchase_price || 0)),
      sort: (i) => Number(i.qty) * Number(i.purchase_price || 0),
    },
    {
      key: "actions",
      header: "عملیات",
      render: (i) => (
        <div className="flex flex-wrap gap-1">
          <button className="btn-ghost btn-xs" onClick={() => openTx(i, "in")}>
            ورود
          </button>
          <button className="btn-ghost btn-xs" onClick={() => openTx(i, "out")}>
            خروج
          </button>
          <button className="btn-ghost btn-xs" onClick={() => openTx(i, "adjust")}>
            اصلاح
          </button>
        </div>
      ),
    },
  ];

  const txColumns: Column<InventoryTransaction>[] = [
    { key: "created_at", header: "تاریخ", render: (t) => <span className="num text-xs">{formatJalaliDateTime(t.created_at)}</span>, sort: (t) => t.created_at },
    {
      key: "tx_type",
      header: "نوع",
      render: (t) => (
        <Badge
          color={
            t.tx_type === "in"
              ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
              : t.tx_type === "out"
                ? "bg-rose-50 text-rose-700 ring-rose-200"
                : t.tx_type === "reserve"
                  ? "bg-blue-50 text-blue-700 ring-blue-200"
                  : t.tx_type === "release"
                    ? "bg-slate-100 text-slate-600 ring-slate-200"
                    : "bg-amber-50 text-amber-700 ring-amber-200"
          }
        >
          {t.tx_type === "in" ? "ورود" : t.tx_type === "out" ? "خروج" : t.tx_type === "reserve" ? "رزرو" : t.tx_type === "release" ? "آزادسازی" : "اصلاح"}
        </Badge>
      ),
    },
    { key: "product_name", header: "کالا", render: (t) => <span className="font-medium">{t.product_name}</span> },
    { key: "qty", header: "مقدار", align: "center", render: (t) => fmtNum(t.qty) },
    { key: "note", header: "توضیح", render: (t) => <span className="text-xs text-slate-500">{t.note}</span> },
    { key: "user_name", header: "کاربر", render: (t) => <span className="text-xs">{t.user_name || "—"}</span> },
  ];

  return (
    <div>
      <PageHeader
        title="مدیریت انبار مرکزی"
        subtitle="موجودی، تراکنش‌های ورود/خروج و هشدار کمبود — همه تغییرات با تراکنش ثبت می‌شوند"
        actions={
          <>
            <a className="btn-ghost" href="/api/export/inventory" download>
              <Download size={15} /> CSV موجودی
            </a>
            <button className="btn-primary" onClick={openWh}>
              <Settings2 size={15} /> {warehouse ? "تنظیمات انبار" : "افزودن انبار"}
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="ارزش موجودی انبار" value={fmtMoney(totalValue)} icon={<WarehouseIcon size={18} />} tone="navy" />
        <StatCard label="کالاهای زیر حد" value={fmtNum(lowCount)} icon={<AlertTriangle size={18} />} tone="amber" />
        <StatCard label="جمع ورودها" value={fmtNum(inQty)} icon={<TrendingDown size={18} />} tone="green" />
        <StatCard label="جمع خروج‌ها" value={fmtNum(outQty)} icon={<TrendingUp size={18} />} tone="rose" />
      </div>

      <div className="mt-4">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "inventory", label: "موجودی کالاها", count: items.length },
            { id: "transactions", label: "تاریخچه ورود و خروج", count: txs.length },
          ]}
        />
      </div>

      {loading ? (
        <Spinner />
      ) : tab === "inventory" ? (
        <>
          {lowCount > 0 && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>
                {lowCount} کالا زیر حداقل موجودی است. برای تأمین، از دکمه «ورود» یا «تأمین جدید» استفاده کنید.
              </span>
            </div>
          )}
          <Card noPad className="mt-3 p-3">
            <DataTable
              rows={items}
              columns={columns}
              searchKeys={["name", "code", "category"]}
              searchPlaceholder="جست‌وجوی کالا…"
              pageSize={10}
            />
          </Card>
        </>
      ) : (
        <Card noPad className="mt-3 p-3">
          <div className="mb-2 flex justify-end">
            <a className="btn-ghost btn-xs" href="/api/export/transactions" download>
              <Download size={13} /> CSV تراکنش‌ها
            </a>
          </div>
          <DataTable rows={txs} columns={txColumns} searchKeys={["product_name", "note"]} pageSize={15} />
        </Card>
      )}

      <Modal
        open={whModal}
        onClose={() => setWhModal(false)}
        title={warehouse ? "تنظیمات انبار مرکزی" : "افزودن انبار مرکزی"}
        subtitle="موقعیت انبار، مبدأ همه مسیرهای توزیع است"
        size="lg"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setWhModal(false)}>
              انصراف
            </button>
            <button className="btn-primary" onClick={saveWh} disabled={whSaving}>
              <Save size={15} /> {whSaving ? "در حال ذخیره…" : "ذخیره انبار"}
            </button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="کد انبار" required>
            <input className="input" value={whForm.code || ""} onChange={(e) => setWhForm({ ...whForm, code: e.target.value })} placeholder="WH-01" />
          </Field>
          <Field label="نام انبار" required>
            <input className="input" value={whForm.name || ""} onChange={(e) => setWhForm({ ...whForm, name: e.target.value })} />
          </Field>
          <Field label="نام مسئول">
            <input className="input" value={whForm.manager || ""} onChange={(e) => setWhForm({ ...whForm, manager: e.target.value })} />
          </Field>
          <Field label="تلفن">
            <input className="input num" dir="ltr" value={whForm.phone || ""} onChange={(e) => setWhForm({ ...whForm, phone: e.target.value })} />
          </Field>
          <Field label="آدرس" className="sm:col-span-2">
            <input className="input" value={whForm.address || ""} onChange={(e) => setWhForm({ ...whForm, address: e.target.value })} />
          </Field>
          <Field label="موقعیت روی نقشه" className="sm:col-span-2" hint="این نقطه مبدأ مسیرهای جاده‌ای است.">
            <LocationPicker
              lat={Number(whForm.lat) || 0}
              lng={Number(whForm.lng) || 0}
              onChange={(la, lo) => setWhForm({ ...whForm, lat: la, lng: lo })}
            />
          </Field>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              checked={!!whForm.is_default}
              onChange={(e) => setWhForm({ ...whForm, is_default: e.target.checked })}
            />
            انبار پیش‌فرض (مبدأ مسیریابی)
          </label>
        </div>
      </Modal>

      <Modal
        open={!!tx}
        onClose={() => setTx(null)}
        title={tx ? `ثبت تراکنش برای ${tx.name}` : ""}
        subtitle="هر تغییر موجودی فقط با تراکنش ثبت می‌شود"
        size="sm"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setTx(null)}>
              انصراف
            </button>
            <button className="btn-primary" onClick={saveTx} disabled={saving}>
              {saving ? "در حال ثبت…" : "ثبت تراکنش"}
            </button>
          </>
        }
      >
        {tx && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {TX_TYPES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTxForm({ ...txForm, type: t.id })}
                  className={`flex items-center gap-2 rounded-xl border p-3 text-xs font-semibold transition ${
                    txForm.type === t.id
                      ? "border-brand-600 bg-blue-50 text-brand-700"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <t.icon size={15} /> {t.label}
                </button>
              ))}
            </div>
            <Field
              label="مقدار"
              required
              hint={
                txForm.type === "adjust"
                  ? "برای کاهش، مقدار منفی وارد کنید (مثلاً 5-)."
                  : "مقدار مثبت وارد کنید."
              }
            >
              <input
                className="input num"
                type="number"
                step="1"
                value={txForm.qty}
                onChange={(e) => setTxForm({ ...txForm, qty: e.target.value })}
              />
            </Field>
            <Field label="توضیح">
              <input
                className="input"
                value={txForm.note}
                onChange={(e) => setTxForm({ ...txForm, note: e.target.value })}
                placeholder="مانند: بار رسیده از تأمین‌کننده"
              />
            </Field>
            <div className="rounded-lg bg-slate-50 p-2 text-[11px] text-slate-500">
              موجودی فعلی: <span className="num font-bold text-ink">{fmtNum(tx.qty)}</span> — در دسترس:{" "}
              <span className="num font-bold text-ink">{fmtNum(tx.available)}</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
