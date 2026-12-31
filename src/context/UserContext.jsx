import { createContext, useState, useContext, useEffect, useCallback } from "react";
import { api, clearStoredSession, getStoredSession, saveStoredSession } from "../services/api.js";
import { disconnectSocket, initiateSocketConnection } from "../socket/socket.js";

const UserContext = createContext(null);

export const UserProvider = ({ children }) => {
    const stored = getStoredSession();
    const [user, setUser] = useState(stored.user);
    const [token, setToken] = useState(stored.token);
    const [loading, setLoading] = useState(Boolean(stored.token));

    const addUser = useCallback((data) => {
        setUser(data);
        const currentToken = sessionStorage.getItem("for-us-session-token");
        if (currentToken) saveStoredSession({ token: currentToken, user: data });
    }, []);

    const signIn = useCallback(({ user: nextUser, token: nextToken }) => {
        saveStoredSession({ token: nextToken, user: nextUser });
        setToken(nextToken);
        setUser(nextUser);
        setLoading(false);
    }, []);

    const removeUser = useCallback(() => {
        const currentToken = sessionStorage.getItem("for-us-session-token");
        api.post("/api/v1/users/logout", {}, { headers: { Authorization: `Bearer ${currentToken}` } }).catch(() => {});
        clearStoredSession();
        disconnectSocket();
        setToken(null);
        setUser(null);
        setLoading(false);
    }, []);

    useEffect(() => {
        let active = true;
        if (!token) {
            setLoading(false);
            return undefined;
        }
        setLoading(true);
        api.get("/api/v1/users/me")
            .then(({ data }) => {
                if (!active) return;
                setUser(data.user);
                saveStoredSession({ token, user: data.user });
            })
            .catch((error) => {
                if (!active) return;
                if (error.response?.status === 401) {
                    clearStoredSession();
                    setToken(null);
                    setUser(null);
                }
            })
            .finally(() => active && setLoading(false));
        return () => { active = false; };
    }, []);

    useEffect(() => {
        const handleUnauthorized = () => {
            clearStoredSession();
            disconnectSocket();
            setToken(null);
            setUser(null);
            setLoading(false);
        };
        window.addEventListener("for-us-unauthorized", handleUnauthorized);
        return () => window.removeEventListener("for-us-unauthorized", handleUnauthorized);
    }, []);

    useEffect(() => {
        if (token && user?._id) initiateSocketConnection(user._id, token);
        else disconnectSocket();
    }, [token, user?._id]);

    return (
        <UserContext.Provider value={{ user, token, loading, addUser, signIn, removeUser }}>
            {children}
        </UserContext.Provider>
    );
};

export const useUser = () => useContext(UserContext);
