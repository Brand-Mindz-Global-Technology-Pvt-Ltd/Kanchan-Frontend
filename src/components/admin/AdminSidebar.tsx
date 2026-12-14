import { useEffect, useRef } from "react";

type SidebarIcon = "dashboard" | "products" | "categories" | "orders" | "customers" | "enquiries" | "home" | "logout";

interface SidebarItem {
  name: string;
  path: string;
  icon: SidebarIcon;
}

const sidebarItems: SidebarItem[] = [
  { name: "Dashboard", path: "/admin", icon: "dashboard" },
  { name: "Products", path: "/admin/products", icon: "products" },
  { name: "Categories", path: "/admin/categories", icon: "categories" },
  { name: "Orders", path: "/admin/orders", icon: "orders" },
  { name: "Customers", path: "/admin/customers", icon: "customers" },
  { name: "Reviews", path: "/admin/reviews", icon: "enquiries" },
  { name: "Enquiries", path: "/admin/enquiries", icon: "enquiries" },
];

function SidebarIcon({ name }: { name: SidebarIcon }) {
  const paths: Record<SidebarIcon, string> = {
    dashboard: "M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6v-9h-6v9Zm0-16v5h6V4h-6Z",
    products: "M12 3c-1.8 2.2-5.5 3.7-5.5 7.1A5.5 5.5 0 0 0 12 15.6a5.5 5.5 0 0 0 5.5-5.5C17.5 6.7 13.8 5.2 12 3Zm0 12.6V21m-3.5-3.2h7",
    categories: "M3 6.5A2.5 2.5 0 0 1 5.5 4h4l2 2h7A2.5 2.5 0 0 1 21 8.5v8A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5v-10Z",
    orders: "M6 3h12v18H6V3Zm3 4h6m-6 4h6m-6 4h4",
    customers: "M16 20v-1.5A3.5 3.5 0 0 0 12.5 15h-5A3.5 3.5 0 0 0 4 18.5V20m6-9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm5-5a2.5 2.5 0 1 1 0 5m2.5 9v-1.5A3.5 3.5 0 0 0 15 15.1",
    enquiries: "M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4h0A2.5 2.5 0 0 1 4 12.5v-7Z",
    home: "m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V10Z",
    logout: "M10 17l5-5-5-5m5 5H3m8-5V5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2v-2",
  };
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}

interface AdminSidebarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  onLogout?: () => void;
  isOpen: boolean;
  isMobileViewport: boolean;
  onClose: () => void;
}

function AdminSidebar({ currentPath, onNavigate, onLogout, isOpen, isMobileViewport, onClose }: AdminSidebarProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isOpen && isMobileViewport) closeButtonRef.current?.focus();
  }, [isOpen, isMobileViewport]);

  const drawerStyle = isMobileViewport
    ? {
        transform: isOpen ? "translateX(0)" : "translateX(-100%)",
        visibility: isOpen ? "visible" as const : "hidden" as const,
        pointerEvents: isOpen ? "auto" as const : "none" as const,
        zIndex: 40,
        transition: "transform 300ms ease-out",
        height: "100dvh",
        minHeight: "100dvh",
      }
    : { transform: "translateX(0)", visibility: "visible" as const, zIndex: 50, transition: "transform 300ms ease-out", height: "100dvh", minHeight: "100dvh" };

  return (
    <>
      {isMobileViewport && isOpen && (
        <button
          type="button"
          aria-label="Close admin navigation"
          className="fixed inset-0 bg-black/45" style={{ zIndex: 30 }}
          onClick={onClose}
        />
      )}
      <aside
        aria-label="Admin navigation"
        style={drawerStyle}
        className="fixed left-0 top-0 flex h-[100dvh] w-64 max-w-[85vw] flex-col bg-[#06452E] shadow-xl"
      >
        <div className="flex items-start justify-between border-b border-[#1A5D40] p-4 sm:p-6">
          <div>
            <h1 className="text-xl font-bold text-white">Kanchan</h1>
            <p className="mt-1 text-sm text-[#A8D5BA]">Admin Panel</p>
          </div>
          {isMobileViewport && (
            <button
              ref={closeButtonRef}
              type="button"
              aria-label="Close admin navigation"
              onClick={onClose}
              className="rounded-lg p-2 text-[#D4E9D9] transition-colors hover:bg-white/10 hover:text-white"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          )}
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-4">
          {sidebarItems.map((item) => {
            const isActive = currentPath === item.path;
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => onNavigate(item.path)}
                className={`flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left transition-all duration-200 ${
                  isActive ? "bg-white font-semibold text-[#06452E]" : "text-[#D4E9D9] hover:bg-white/10 hover:text-white"
                }`}
              >
                <SidebarIcon name={item.icon} />
                <span className="text-sm">{item.name}</span>
              </button>
            );
          })}
        </nav>
        <div className="space-y-1 border-t border-[#1A5D40] p-4">
          <button
            type="button"
            onClick={() => onNavigate("/")}
            className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-[#D4E9D9] transition-all duration-200 hover:bg-white/10 hover:text-white"
          >
            <SidebarIcon name="home" />
            <span className="text-sm">Back to Website</span>
          </button>
          {onLogout && (
            <button
              type="button"
              onClick={() => { onClose(); onLogout(); }}
              className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-red-300 transition-all duration-200 hover:bg-red-500/20 hover:text-red-100"
            >
              <SidebarIcon name="logout" />
              <span className="text-sm">Logout</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}

export default AdminSidebar;
