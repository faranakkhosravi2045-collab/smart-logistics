"use client";

import { useEffect, useState } from "react";
import { Save, Plus, Pencil, Trash2, ShieldCheck, UserPlus, Settings2, Map, Coins, Clock } from "lucide-react";
import { api } from "@/components/hooks";
import { PageHeader, Card, Field, Badge, Modal, ConfirmDialog, Spinner, InfoRow } from "@/components/ui";
import { useToast } from "@/components/Toast";
import type { User, Warehouse } from "@/lib/types";
import TimeInput from "@/components/TimeInput";

export default function SettingsPage() {
  const [settings, setSettings] = useState<any>({});
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [me, setMe] = useState<User | null>(null);
  const [userModal, setUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [userForm, setUserForm] = useState({ name: "", username: "", password: "", role: "operator" });
  const [delUser, setDelUser] = useState<User | null>(null);
  const toast = useToast();

  const load = async () => {
    try {
      const [data, meta, usersData] = await Promise.all([
        api("/api/settings"),
        api("/api/meta"),
        api("/api/users").catch(() => []),
      ]);
      setSettings(data.settings);
      setWarehouses(data.warehouses);
      setMe(meta.user);
      setUsers(usersData || []);
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const isAdmin = me?.role === "admin";

  const save = async () => {
    setSaving(true);
    try {
      const payload: any = { ...settings };
      for (const k of [
        "service_time",
        "stop_cost",
        "toll_cost",
        "traffic_factor",
        "max_stops",
        "max_delay",
        "cost_weight",
        "time_weight",
        "time_value_per_min",
        "default_warehouse_id",
      ]) {
        if (payload[k] !== undefined) payload[k] = Number(payload[k]);
      }
      const res = await api("/api/settings", { method: "PUT", body: JSON.stringify(payload) });
      setSettings(res);
      toast("تنظیمات سیستم ذخیره شد.");
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const openAddUser = () => {
    setEditingUser(null);
    setUserForm({ name: "", username: "", password: "", role: "operator" });
    setUserModal(true);
  };
  const openEditUser = (u: User) => {
    setEditingUser(u);
    setUserForm({ name: u.name, username: u.username, password: "", role: u.role });
    setUserModal(true);
  };

  const saveUser = async () => {
    try {
      if (!userForm.name || !userForm.username) return toast("نام و نام کاربری الزامی است.", "error");
      if (editingUser) {
        await api(`/api/users/${editingUser.id}`, { method: "PUT", body: JSON.stringify(userForm) });
      } else {
        if (!userForm.password) return toast("رمز عبور الزامی است.", "error");
        await api("/api/users", { method: "POST", body: JSON.stringify(userForm) });
      }
      toast(editingUser ? "کاربر ویرایش شد." : "کاربر جدید ایجاد شد.");
      setUserModal(false);
      await load();
    } catch (e: any) {
      toast(e.message, "error");
    }
  };

  const removeUser = async () => {
    if (!delUser) return;
    try {
      await api(`/api/users/${delUser.id}`, { method: "DELETE" });
      toast("کاربر حذف شد.");
      setDelUser(null);
      await load();
    } catch (e: any) {
      toast(e.message, "error");
      setDelUser(null);
    }
  };

  const set = (key: string, value: any) => setSettings({ ...settings, [key]: value });

  if (loading) return <Spinner label="در حال بارگذاری تنظیمات…" />;

  return (
    <div>
      <PageHeader
        title="تنظیمات سیستم"
        subtitle="پارامترهای هزینه، الگوریتم، نقشه، تاریخ و مدیریت کاربران"
        actions={
          <button className="btn-primary" onClick={save} disabled={saving || !isAdmin}>
            <Save size={16} /> {saving ? "در حال ذخیره…" : "ذخیره تنظیمات"}
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card title="تنظیمات عمومی" subtitle="واحدها و اطلاعات سازمان">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="نام سازمان">
              <input className="input" value={settings.company_name || ""} onChange={(e) => set("company_name", e.target.value)} />
            </Field>
            <Field label="واحد پول">
              <select className="input" value={settings.currency || "تومان"} onChange={(e) => set("currency", e.target.value)}>
                <option value="تومان">تومان</option>
                <option value="ریال">ریال</option>
              </select>
            </Field>
            <Field label="واحد مسافت">
              <select className="input" value={settings.distance_unit || "کیلومتر"} onChange={(e) => set("distance_unit", e.target.value)}>
                <option value="کیلومتر">کیلومتر</option>
                <option value="مایل">مایل</option>
              </select>
            </Field>
            <Field label="واحد سرعت">
              <input className="input" value={settings.speed_unit || ""} onChange={(e) => set("speed_unit", e.target.value)} />
            </Field>
            <Field label="شروع ساعت کاری">
              <TimeInput value={settings.work_start || "08:00"} onChange={(v) => set("work_start", v)} />
            </Field>
            <Field label="پایان ساعت کاری">
              <TimeInput value={settings.work_end || "18:00"} onChange={(v) => set("work_end", v)} />
            </Field>
            <Field label="انبار مرکزی پیش‌فرض">
              <select className="input" value={settings.default_warehouse_id || ""} onChange={(e) => set("default_warehouse_id", Number(e.target.value))}>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.code})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="قالب تاریخ">
              <select className="input" value={settings.date_format || "jalali"} onChange={(e) => set("date_format", e.target.value)}>
                <option value="jalali">شمسی (جلالی)</option>
                <option value="gregorian">میلادی</option>
              </select>
            </Field>
          </div>
          <div className="mt-3 rounded-xl bg-slate-50 p-3 text-[11px] leading-6 text-slate-500">
            تاریخ‌ها در پایگاه داده به‌صورت استاندارد میلادی ذخیره و در رابط کاربری با تقویم جلالی (Asia/Tehran) نمایش داده می‌شوند.
          </div>
        </Card>

        <Card title="تنظیمات هزینه و الگوریتم" subtitle="پارامترهای محاسبه و مسیریابی">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="زمان خدمات هر توقف (دقیقه)">
              <input className="input num" type="number" value={settings.service_time ?? 10} onChange={(e) => set("service_time", e.target.value)} />
            </Field>
            <Field label="هزینه هر توقف (تومان)">
              <input className="input num" type="number" value={settings.stop_cost ?? 20000} onChange={(e) => set("stop_cost", e.target.value)} />
            </Field>
            <Field label="هزینه عوارض پایه (تومان)">
              <input className="input num" type="number" value={settings.toll_cost ?? 0} onChange={(e) => set("toll_cost", e.target.value)} />
            </Field>
            <Field label="شرایط ترافیک پیش‌فرض">
              <select className="input" value={settings.traffic_mode || "normal"} onChange={(e) => set("traffic_mode", e.target.value)}>
                <option value="normal">عادی</option>
                <option value="traffic">ترافیک سنگین</option>
              </select>
            </Field>
            <Field label="حداکثر توقف در هر مسیر">
              <input className="input num" type="number" value={settings.max_stops ?? 20} onChange={(e) => set("max_stops", e.target.value)} />
            </Field>
            <Field label="حداکثر تأخیر مجاز (دقیقه)">
              <input className="input num" type="number" value={settings.max_delay ?? 60} onChange={(e) => set("max_delay", e.target.value)} />
            </Field>
            <Field label="وزن هزینه (۰ تا ۱)">
              <input className="input num" type="number" step="0.05" min="0" max="1" value={settings.cost_weight ?? 0.6} onChange={(e) => set("cost_weight", e.target.value)} />
            </Field>
            <Field label="وزن زمان (۰ تا ۱)">
              <input className="input num" type="number" step="0.05" min="0" max="1" value={settings.time_weight ?? 0.4} onChange={(e) => set("time_weight", e.target.value)} />
            </Field>
            <Field label="ارزش هر دقیقه (تومان)">
              <input className="input num" type="number" value={settings.time_value_per_min ?? 5000} onChange={(e) => set("time_value_per_min", e.target.value)} />
            </Field>
            <Field label="الگوریتم">
              <select className="input" value={settings.algorithm || "savings-2opt"} onChange={(e) => set("algorithm", e.target.value)}>
                <option value="savings-2opt">Savings + 2-Opt / Or-Opt</option>
              </select>
            </Field>
          </div>
        </Card>

        <Card title="تنظیمات نقشه" subtitle="لایه نقشه و موتور مسیریابی">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="منبع نقشه">
              <select className="input" value={settings.map_tile || "osm"} onChange={(e) => set("map_tile", e.target.value)}>
                <option value="osm">OpenStreetMap</option>
              </select>
            </Field>
            <Field label="موتور مسیریابی">
              <input className="input" value="OSRM — router.project-osrm.org" disabled />
            </Field>
          </div>
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-blue-50/60 p-3 text-[11px] leading-6 text-brand-700">
            <Map size={14} className="mt-1 shrink-0" />
            مسیرها از شبکه جاده‌ای OpenStreetMap محاسبه می‌شوند. در صورت قطع سرویس، سیستم هشدار می‌دهد و مسیر مستقیم را جایگزین مسیر واقعی نمی‌کند.
          </div>
        </Card>

        <Card title="مدیریت دسترسی و کاربران" subtitle="فقط مدیر سیستم امکان مدیریت کاربران را دارد">
          {isAdmin ? (
            <>
              <div className="mb-2 flex justify-end">
                <button className="btn-primary btn-xs" onClick={openAddUser}>
                  <UserPlus size={14} /> کاربر جدید
                </button>
              </div>
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-2 text-right">نام</th>
                      <th className="px-3 py-2 text-right">نام کاربری</th>
                      <th className="px-3 py-2 text-right">نقش</th>
                      <th className="px-3 py-2 text-right">عملیات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id} className="border-t border-slate-100">
                        <td className="px-3 py-2 font-medium">{u.name}</td>
                        <td className="num px-3 py-2">{u.username}</td>
                        <td className="px-3 py-2">
                          <Badge color={u.role === "admin" ? "bg-violet-50 text-violet-700 ring-violet-200" : "bg-slate-100 text-slate-600 ring-slate-200"}>
                            {u.role === "admin" ? "مدیر" : "عملیات"}
                          </Badge>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex gap-1">
                            <button className="btn-ghost btn-xs" onClick={() => openEditUser(u)}>
                              <Pencil size={13} />
                            </button>
                            <button className="btn-ghost btn-xs text-rose-600" onClick={() => setDelUser(u)} disabled={u.id === me?.id}>
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-3 rounded-xl bg-slate-50 p-3 text-[11px] leading-6 text-slate-500">
                <p className="flex items-center gap-1 font-bold text-ink"><ShieldCheck size={13} /> سطوح دسترسی</p>
                <p>مدیر: دسترسی کامل شامل تنظیمات، کاربران و پاک‌سازی اطلاعات.</p>
                <p>کاربر عملیات: ثبت و ویرایش فروشگاه، سفارش، انبار و اجرای شبیه‌سازی.</p>
              </div>
            </>
          ) : (
            <div className="rounded-xl bg-amber-50 p-4 text-xs text-amber-800">
              شما با نقش «کاربر عملیات» وارد شده‌اید و به مدیریت کاربران دسترسی ندارید.
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={userModal}
        onClose={() => setUserModal(false)}
        title={editingUser ? "ویرایش کاربر" : "کاربر جدید"}
        size="sm"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setUserModal(false)}>
              انصراف
            </button>
            <button className="btn-primary" onClick={saveUser}>
              ذخیره کاربر
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="نام و نام خانوادگی" required>
            <input className="input" value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} />
          </Field>
          <Field label="نام کاربری" required>
            <input className="input" dir="ltr" value={userForm.username} onChange={(e) => setUserForm({ ...userForm, username: e.target.value })} />
          </Field>
          <Field label="رمز عبور" required={!editingUser} hint={editingUser ? "برای تغییر رمز، مقدار جدید وارد کنید." : "حداقل ۴ کاراکتر"}>
            <input className="input" type="password" dir="ltr" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} />
          </Field>
          <Field label="نقش">
            <select className="input" value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}>
              <option value="operator">کاربر عملیات</option>
              <option value="admin">مدیر سیستم</option>
            </select>
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!delUser}
        onClose={() => setDelUser(null)}
        onConfirm={removeUser}
        title="حذف کاربر"
        message={
          <>
            کاربر <span className="font-bold text-ink">{delUser?.name}</span> حذف شود؟ این عملیات قابل بازگشت نیست.
          </>
        }
        confirmText="حذف کاربر"
      />
    </div>
  );
}
