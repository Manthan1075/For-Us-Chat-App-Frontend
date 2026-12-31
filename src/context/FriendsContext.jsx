import { createContext, useContext, useState, useCallback } from "react";

const FriendsContext = createContext();

export const FriendsProvider = ({ children }) => {
    const [friends, setFriends] = useState([]);

    const setAllFriends = useCallback((friendsList, onlineUsers) => {
        setFriends(
            friendsList.map(friend => ({
                ...friend,
                isOnline: Array.isArray(onlineUsers) ? onlineUsers.includes(friend._id) : !!friend.isOnline
            }))
        );
    }, []);

    const setOnlineFriends = useCallback((onlineUsers) => {
        setFriends(prevFriends =>
            prevFriends.map(friend => ({
                ...friend,
                isOnline: Array.isArray(onlineUsers) ? onlineUsers.includes(friend._id) : !!friend.isOnline
            }))
        );
    }, []);

    return (
        <FriendsContext.Provider value={{
            friends,
            setAllFriends,
            setOnlineFriends
        }}>
            {children}
        </FriendsContext.Provider>
    );
};

export const useFriends = () => useContext(FriendsContext);
