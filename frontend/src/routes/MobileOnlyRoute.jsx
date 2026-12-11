import { Navigate, Outlet } from "react-router-dom";
import { useEffect, useState } from "react";
import { isMobileAccess } from "../utils/mobileAccess";

const MobileOnlyRoute = () => {
  const [mobileAccess, setMobileAccess] = useState(isMobileAccess());

  useEffect(() => {
    const updateAccess = () => setMobileAccess(isMobileAccess());
    window.addEventListener("resize", updateAccess);
    return () => window.removeEventListener("resize", updateAccess);
  }, []);

  return mobileAccess ? <Outlet /> : <Navigate to="/dashboard/feed" replace />;
};

export default MobileOnlyRoute;

