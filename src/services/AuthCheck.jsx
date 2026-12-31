import { Navigate, Outlet } from "react-router-dom";
import { useUser } from "../context/UserContext";

function AuthCheck() {
    const { user, loading } = useUser();

    if (loading) return <div className="grid min-h-dvh place-items-center text-muted-foreground">Restoring your session…</div>;

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    return <Outlet />;
}

export default AuthCheck;
