import { Outlet } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import AdminIconNav from "../components/AdminIconNav";
import "../pages/dashboard/Dashboard.css";
import "./AdminLayout.css";

const AdminLayout = () => (
  <div className="shell__dash admin-shell">
    <Sidebar />
    <main className="content__dash admin-shell-content">
      <header className="admin-mobile-toolbar">
        <AdminIconNav />
      </header>
      <Outlet />
    </main>
  </div>
);

export default AdminLayout;
