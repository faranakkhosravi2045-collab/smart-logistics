import Link from "next/link";
import {
  BookOpen,
  LayoutDashboard,
  Warehouse,
  Package,
  Boxes,
  Store,
  ShoppingCart,
  Truck,
  FlaskConical,
  Map,
  Scale,
  BarChart3,
  Download,
  ChevronLeft,
  CheckCircle2,
  Info,
} from "lucide-react";
import { PageHeader, Card, Badge } from "@/components/ui";

const STEPS = [
  {
    icon: LayoutDashboard,
    title: "معرفی داشبورد",
    href: "/",
    body: "پس از ورود، داشبورد نمای لحظه‌ای فروشگاه‌ها، سفارش‌ها، موجودی انبار، ناوگان، مسافت و هزینه‌ها را نشان می‌دهد. کارت‌های آماری و نمودارها مستقیماً از پایگاه داده محاسبه می‌شوند و با هر تغییر به‌روز می‌شوند.",
    points: ["شاخص‌های کلیدی در بالای صفحه", "هشدار کمبود موجودی و تأخیر تحویل", "نمودار هزینه واقعی و بهینه"],
  },
  {
    icon: Warehouse,
    title: "افزودن انبار",
    href: "/warehouse",
    body: "انبار مرکزی، مبدأ همه مسیرها است. در بخش مدیریت انبار می‌توانید موقعیت جغرافیایی، مشخصات و مقادیر موجودی را مدیریت کنید. تمام تغییرات موجودی فقط از طریق تراکنش ثبت می‌شود.",
    points: ["مشخصات انبار مرکزی", "ثبت ورود، خروج و اصلاح", "تاریخچه گردش کالا"],
  },
  {
    icon: Package,
    title: "ثبت کالا",
    href: "/products",
    body: "برای هر کالا کد، نام، دسته، واحد شمارش، وزن و حجم هر واحد و حداقل موجودی را تعریف کنید. وزن و حجم در محاسبه ظرفیت خودرو و مسیریابی استفاده می‌شود.",
    points: ["کد یکتا برای هر کالا", "وزن و حجم واقعی هر واحد", "قیمت خرید برای گزارش ارزش موجودی"],
  },
  {
    icon: Boxes,
    title: "ثبت موجودی",
    href: "/warehouse",
    body: "از کارت‌های ورود، خروج، اصلاح و تأمین جدید استفاده کنید. سیستم از موجودی منفی جلوگیری می‌کند و هر تراکنش را با زمان، کاربر و مرجع ثبت می‌کند.",
    points: ["موجودی در دسترس = موجودی − رزرو", "هشدار خودکار کمبود", "گزارش گردش کالا"],
  },
  {
    icon: Store,
    title: "افزودن فروشگاه",
    href: "/stores",
    body: "فروشگاه را با کد، مسئول، تماس، پنجره زمانی دریافت و موقعیت جغرافیایی ثبت کنید. انتخاب موقعیت روی نقشه برای مسیریابی جاده‌ای ضروری است.",
    points: ["انتخاب موقعیت با کلیک روی نقشه", "پنجره زمانی دریافت کالا", "ویرایش و غیرفعال‌سازی کنترل‌شده"],
  },
  {
    icon: ShoppingCart,
    title: "ثبت سفارش",
    href: "/orders",
    body: "سفارش می‌تواند چند کالا داشته باشد. هنگام ثبت، موجودی در دسترس بررسی می‌شود؛ در صورت کمبود، سیستم هشدار می‌دهد. برای سفارش تأییدشده می‌توانید موجودی را رزرو کنید.",
    points: ["چند آیتم در هر سفارش", "بررسی موجودی هنگام ثبت", "رزرو و آزادسازی موجودی"],
  },
  {
    icon: Truck,
    title: "تعریف ناوگان",
    href: "/fleet",
    body: "خودرو را با ظرفیت وزنی و حجمی، هزینه ثابت هر سفر، هزینه هر کیلومتر، سرعت متوسط و سرعت در ترافیک تعریف کنید. این پارامترها در حل مسئله VRP و محاسبه هزینه استفاده می‌شوند.",
    points: ["ظرفیت وزنی و حجمی", "هزینه ثابت و هزینه کیلومتر", "راننده و وضعیت فعال"],
  },
  {
    icon: FlaskConical,
    title: "اجرای شبیه‌سازی",
    href: "/simulation",
    body: "سفارش‌های واجد شرایط را انتخاب و اولویت هزینه، زمان یا حالت متعادل را تعیین کنید. الگوریتم Savings همراه با 2-Opt مسیرها را می‌سازد و مسافت واقعی جاده‌ای را از OSRM می‌گیرد.",
    points: ["انتخاب چند سفارش", "تنظیم وزن هزینه و زمان", "ذخیره خودکار نتایج با Snapshot"],
  },
  {
    icon: Map,
    title: "مشاهده نقشه",
    href: "/map",
    body: "نقشه زنده مسیرهای جاده‌ای واقعی را با رنگ جداگانه برای هر خودرو نمایش می‌دهد. ترتیب توقف‌ها، زمان ورود، مسافت رفت و برگشت و تأخیر هر فروشگاه قابل مشاهده است.",
    points: ["مسیر روی شبکه جاده‌ای", "پاپ‌آپ اطلاعات فروشگاه", "جزئیات هر مسیر و توقف"],
  },
  {
    icon: Scale,
    title: "مقایسه هزینه‌ها",
    href: "/optimize",
    body: "هزینه واقعی دستی و خودکار را ثبت کنید و آن را با هزینه بهینه مقایسه کنید. درصد صرفه‌جویی از فرمول ((واقعی − بهینه) ÷ واقعی) × ۱۰۰ محاسبه می‌شود.",
    points: ["محاسبه دستی هزینه واقعی", "محاسبه خودکار از مسیرها", "نمودار مقایسه سه هزینه"],
  },
  {
    icon: BarChart3,
    title: "مشاهده گزارش‌ها",
    href: "/reports",
    body: "گزارش سفرها، عملکرد ناوگان، هزینه‌ها، سفارش‌ها، موجودی، ورود و خروج، صرفه‌جویی و فروشگاه‌ها با فیلتر تاریخ شمسی در دسترس است.",
    points: ["فیلتر بازه زمانی شمسی", "خلاصه و جزئیات هر گزارش", "تحلیل عملکرد هر خودرو"],
  },
  {
    icon: Download,
    title: "دریافت خروجی CSV",
    href: "/reports",
    body: "تمام بخش‌های اصلی دکمه CSV دارند. فایل‌ها با UTF-8 BOM تولید می‌شوند تا فارسی در Excel درست نمایش داده شود و می‌توانید بازه زمانی را انتخاب کنید.",
    points: ["UTF-8 BOM برای فارسی", "خروجی ناوگان، فروشگاه، سفارش و سفر", "خروجی گزارش هزینه و شبیه‌سازی"],
  },
];

const FAQ = [
  { q: "چرا مسیرها مستقیم نیستند؟", a: "مسیرها با موتور OSRM روی شبکه واقعی جاده‌ها محاسبه می‌شوند. اگر سرویس مسیریابی در دسترس نباشد، سیستم پیام می‌دهد و فاصله را با ضریب جاده‌ای تخمین می‌زند؛ مسیر مستقیم جایگزین مسیر واقعی نمی‌شود." },
  { q: "آیا نتایج شبیه‌سازی‌های قبلی با تغییر هزینه خودرو عوض می‌شوند؟", a: "خیر. برای هر شبیه‌سازی Snapshot از پارامترهای ناوگان، سفارش‌ها و تنظیمات ذخیره می‌شود؛ نتایج قبلی ثابت می‌مانند." },
  { q: "موجودی انبار چه زمانی کاهش می‌یابد؟", a: "فقط هنگام ثبت تحویل در شبیه‌سازی. ثبت مجدد تحویل برای یک سفارش مجاز نیست و موجودی دو بار کاهش نمی‌یابد." },
  { q: "برای پاک‌سازی اطلاعات چه چیزی لازم است؟", a: "نقش مدیر و تأیید دو مرحله‌ای؛ در مرحله دوم باید عبارت DELETE را وارد کنید. قبل از پاک‌سازی کامل می‌توانید نسخه پشتیبان JSON تهیه کنید." },
];

export default function GuidePage() {
  return (
    <div>
      <PageHeader
        title="راهنمای سیستم"
        subtitle="گام‌های استفاده از سامانه هوشمند مدیریت لجستیک"
        actions={
          <Badge color="bg-blue-50 text-blue-700 ring-blue-200">
            <BookOpen size={12} /> نسخه راهنما ۱٫۰
          </Badge>
        }
      />

      <div className="mb-6 overflow-hidden rounded-2xl bg-navy-950 p-6 text-white sm:p-8">
        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-600/25 blur-3xl" />
        <div className="relative">
          <p className="text-[11px] font-bold tracking-[0.25em] text-success-400">QUICK START</p>
          <h2 className="mt-2 text-xl font-black sm:text-2xl">مسیر پیشنهادی برای شروع</h2>
          <p className="mt-2 max-w-3xl text-sm leading-7 text-white/55">
            ابتدا انبار و کالاها را تعریف کنید، سپس فروشگاه‌ها و ناوگان را ثبت کنید و در پایان سفارش‌ها را برای شبیه‌سازی انتخاب کنید. هر
            گام به پایگاه داده متصل است و بدون داده ساختگی کار می‌کند.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {["انبار مرکزی", "کالاها و موجودی", "فروشگاه‌ها", "ناوگان", "سفارش‌ها", "شبیه‌سازی"].map((s, i) => (
              <span key={s} className="flex items-center gap-1.5 rounded-full bg-white/8 px-3 py-1.5 text-[11px]">
                <span className="num flex h-4 w-4 items-center justify-center rounded-full bg-success-500 text-[9px] font-bold text-navy-950">
                  {i + 1}
                </span>
                {s}
                {i < 5 && <ChevronLeft size={12} className="text-white/30" />}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {STEPS.map((s, i) => (
          <Card key={s.title} className="relative overflow-hidden">
            <div className="mb-3 flex items-start justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-navy-900 to-brand-700 text-white shadow-sm">
                <s.icon size={20} />
              </div>
              <span className="num text-3xl font-black text-slate-100">{i + 1}</span>
            </div>
            <h3 className="text-sm font-bold text-ink">{s.title}</h3>
            <p className="mt-2 text-xs leading-6 text-slate-500">{s.body}</p>
            <ul className="mt-3 space-y-1">
              {s.points.map((p) => (
                <li key={p} className="flex items-start gap-1.5 text-[11px] text-slate-600">
                  <CheckCircle2 size={12} className="mt-0.5 shrink-0 text-success-600" />
                  {p}
                </li>
              ))}
            </ul>
            <Link href={s.href} className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-brand-700 hover:text-brand-600">
              رفتن به بخش <ChevronLeft size={12} />
            </Link>
          </Card>
        ))}
      </div>

      <Card className="mt-4" title="نکته‌های مهم" subtitle="برای استفاده صحیح و بدون خطا">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex gap-2 rounded-xl border border-slate-100 p-3 text-xs leading-6 text-slate-500">
            <Info size={15} className="mt-0.5 shrink-0 text-brand-600" />
            <span>
              همه تاریخ‌ها در پایگاه داده به شکل میلادی ذخیره می‌شوند و در رابط کاربری با تقویم شمسی و ساعت دقیق نمایش داده می‌شوند.
            </span>
          </div>
          <div className="flex gap-2 rounded-xl border border-slate-100 p-3 text-xs leading-6 text-slate-500">
            <Info size={15} className="mt-0.5 shrink-0 text-brand-600" />
            <span>
              هزینه بهینه خروجی واقعی الگوریتم است و با تغییر ترکیب خودروها و ترتیب مراجعه محاسبه می‌شود؛ عدد ثابت یا تصادفی نیست.
            </span>
          </div>
          <div className="flex gap-2 rounded-xl border border-slate-100 p-3 text-xs leading-6 text-slate-500">
            <Info size={15} className="mt-0.5 shrink-0 text-brand-600" />
            <span>
              برای حذف سفارش تحویل‌شده یا سفر تکمیل‌شده، از ثبت اصلاحیه استفاده کنید؛ حذف مستقیم مجاز نیست.
            </span>
          </div>
          <div className="flex gap-2 rounded-xl border border-slate-100 p-3 text-xs leading-6 text-slate-500">
            <Info size={15} className="mt-0.5 shrink-0 text-brand-600" />
            <span>
              اطلاعات نمونه با نشان «داده نمونه» مشخص شده‌اند و از بخش پاک‌سازی اطلاعات قابل حذف هستند.
            </span>
          </div>
        </div>
      </Card>

      <Card className="mt-4" title="پرسش‌های متداول">
        <div className="grid gap-3 md:grid-cols-2">
          {FAQ.map((f) => (
            <div key={f.q} className="rounded-xl border border-slate-100 p-3">
              <p className="text-xs font-bold text-navy-900">{f.q}</p>
              <p className="mt-1.5 text-xs leading-6 text-slate-500">{f.a}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
