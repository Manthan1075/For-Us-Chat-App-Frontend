import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import UserChat from "./UserChat.jsx";
import CreateUser from "./CreateUser.jsx";
import CreateGroup from "./CreateGroup.jsx";
import { fetchAllUsers } from "../services/userServices.js";
import {
  fetchConversations,
  openDirectConversation,
} from "../services/conversationServices.js";
import { useUser } from "../context/UserContext.jsx";
import { useFriends } from "../context/FriendsContext.jsx";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";
import {
  SidebarOpen,
  X,
  UserPlus,
  Users,
  RefreshCw,
  Images,
} from "lucide-react";
import { subscribe, getSocket } from "../socket/socket.js";
import { toast } from "react-toastify";

const idOf = (value) => String(value?._id || value);
const previewOf = (message) => {
  if (!message) return "";
  if (message.isDeleted) return "Message deleted";
  return (
    message.text ||
    (message.isDrawing ? "Drawing" : message.image ? "Photo" : "")
  );
};

function Chatbar() {
  const { user } = useUser();
  const { friends, setAllFriends, setOnlineFriends } = useFriends();
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(() => window.innerWidth >= 768);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const onlineUsersRef = useRef([]);

  const loadPeople = useCallback(async () => {
    const result = await fetchAllUsers();
    if (!result.success)
      throw new Error(result.message || "Failed to load users.");
    setAllFriends(result.users, onlineUsersRef.current);
  }, [setAllFriends]);

  const loadConversations = useCallback(async () => {
    const result = await fetchConversations();
    if (!result.success)
      throw new Error(result.message || "Failed to load conversations.");
    setConversations(result.conversations || []);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadPeople(), loadConversations()]);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, [loadConversations, loadPeople]);

  useEffect(() => {
    if (!user?._id) return;
    refresh();
    const stopPresence = subscribe("online_users", (ids) => {
      const next = ids || [];
      onlineUsersRef.current = next;
      setOnlineUsers(next);
      setOnlineFriends(next);
    });
    const refreshOnMessage = subscribe("message:new", () => {
      void loadConversations().catch(() => {});
    });
    const refreshOnRead = subscribe("messages:read", () => {
      void loadConversations().catch(() => {});
    });
    const refreshOnDelete = subscribe("message:deleted", () => {
      void loadConversations().catch(() => {});
    });
    const refreshOnActivity = subscribe("conversation:activity", () => {
      void loadConversations().catch(() => {});
    });
    const refreshOnConversation = subscribe("conversation:created", () => {
      void refresh().catch(() => {});
    });
    const refreshOnConversationDeleted = subscribe(
      "conversation:deleted",
      () => {
        void refresh().catch(() => {});
      },
    );
    getSocket()?.emit("get_online_users");
    return () => {
      stopPresence?.();
      refreshOnMessage?.();
      refreshOnRead?.();
      refreshOnDelete?.();
      refreshOnActivity?.();
      refreshOnConversation?.();
      refreshOnConversationDeleted?.();
    };
  }, [user?._id, refresh, loadConversations, setOnlineFriends]);

  const groups = useMemo(
    () => conversations.filter((item) => item.isGroup),
    [conversations],
  );
  const directByUser = useMemo(() => {
    const map = new Map();
    conversations
      .filter((item) => !item.isGroup)
      .forEach((item) => {
        const peer = item.participants
          ?.map((participant) => participant.user)
          .find((person) => idOf(person) !== String(user?._id));
        if (peer) map.set(idOf(peer), item);
      });
    return map;
  }, [conversations, user?._id]);
  const visibleFriends = useMemo(
    () =>
      friends
        .filter((person) =>
          person.username?.toLowerCase().includes(search.toLowerCase()),
        )
        .sort((first, second) => {
          const firstDate = directByUser.get(first._id)?.lastMessageAt;
          const secondDate = directByUser.get(second._id)?.lastMessageAt;
          if (firstDate && secondDate)
            return new Date(secondDate) - new Date(firstDate);
          if (firstDate) return -1;
          if (secondDate) return 1;
          return first.username.localeCompare(second.username);
        }),
    [friends, search, directByUser],
  );
  const visibleGroups = useMemo(
    () =>
      groups.filter((item) =>
        item.title?.toLowerCase().includes(search.toLowerCase()),
      ),
    [groups, search],
  );

  const openPerson = async (personId) => {
    const result = await openDirectConversation(personId);
    if (!result.success)
      return toast.error(result.message || "Could not open chat.");
    void loadConversations().catch(() => {});
    navigate(`/chat/${result.conversation._id}`);
    if (window.innerWidth < 768) setIsOpen(false);
  };

  const openGroup = (id) => {
    navigate(`/chat/${id}`);
    if (window.innerWidth < 768) setIsOpen(false);
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="fixed top-3 left-2 z-[100] rounded-full bg-background shadow md:hidden"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? "Close chats" : "Open chats"}
        aria-expanded={isOpen}
      >
        {isOpen ? <X size={24} /> : <SidebarOpen size={24} />}
      </Button>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 md:hidden z-40"
          onClick={() => setIsOpen(false)}
        />
      )}

      <div
        className={`relative h-full flex-none transition-[width] duration-300 md:w-80 ${isOpen ? "md:w-80" : "md:w-0"}`}
      >
        {!isOpen && (
          <Button
            variant="ghost"
            size="icon"
            className="absolute left-2 top-2 z-20 hidden rounded-full bg-background shadow md:inline-flex"
            onClick={() => setIsOpen(true)}
            aria-label="Open chats"
            aria-expanded={false}
          >
            <SidebarOpen size={20} />
          </Button>
        )}
        <aside
          className={`fixed md:static top-0 left-0 h-dvh md:h-full w-80 max-w-[88vw] md:w-full md:max-w-none bg-background border-r z-50 shadow-md md:shadow-none transition-transform duration-300 overflow-hidden flex flex-col ${isOpen ? "translate-x-0 md:visible md:pointer-events-auto" : "-translate-x-full md:translate-x-0 md:invisible md:pointer-events-none"}`}
        >
          <div className="flex items-center justify-between gap-2 p-4 border-b bg-background">
            <h2 className="font-semibold text-xl ml-10 md:ml-0">Chats</h2>
            <div className="ml-auto flex items-center gap-2">
              <Button
                onClick={refresh}
                variant="outline"
                size="icon"
                title="Refresh chats"
                disabled={loading}
              >
                <RefreshCw
                  className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
                />
              </Button>
              <Button
                onClick={() => setIsOpen(false)}
                variant="ghost"
                size="icon"
                className="hidden md:inline-flex"
                aria-label="Close chats"
                aria-expanded={isOpen}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="p-3 space-y-2">
            <Button
              variant="outline"
              className="w-full justify-start rounded-xl"
              onClick={() => {
                navigate("/media");
                if (window.innerWidth < 768) setIsOpen(false);
              }}
            >
              <Images className="mr-2 h-4 w-4" /> Media library
            </Button>
            <Input
              aria-label="Search chats and people"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search people and groups"
            />
            <div className="flex gap-2">
              {user?.role === "admin" && (
                <Dialog
                  open={groupDialogOpen}
                  onOpenChange={setGroupDialogOpen}
                >
                  <DialogTrigger asChild>
                    <Button variant="outline" className="flex-1">
                      <Users className="mr-2 h-4 w-4" />
                      New group
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <CreateGroup
                      onCreated={(conversation) => {
                        setGroupDialogOpen(false);
                        void loadConversations().catch(() => {});
                        openGroup(conversation._id);
                      }}
                    />
                  </DialogContent>
                </Dialog>
              )}
              {user?.role === "admin" && (
                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="icon" title="Create user">
                      <UserPlus className="h-4 w-4" />
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <CreateUser
                      onCreated={() => {
                        void refresh();
                      }}
                    />
                  </DialogContent>
                </Dialog>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-3 pb-6 space-y-5">
            {visibleGroups.length > 0 && (
              <section>
                <h3 className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Groups
                </h3>
                <div className="space-y-1">
                  {visibleGroups.map((group) => (
                    <button
                      key={group._id}
                      onClick={() => openGroup(group._id)}
                      className={`w-full flex items-center gap-3 rounded-xl p-3 text-left hover:bg-muted ${conversationId === group._id ? "bg-indigo-50 dark:bg-indigo-950/40" : ""}`}
                    >
                      <span className="h-11 w-11 shrink-0 rounded-full bg-indigo-100 dark:bg-indigo-900 grid place-items-center text-indigo-700 dark:text-indigo-200">
                        <Users size={20} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">
                          {group.title}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {previewOf(group.lastMessage) ||
                            `${group.participants?.length || 0} members`}
                        </span>
                      </span>
                      {group.unreadCount > 0 && (
                        <span className="rounded-full bg-primary px-2 py-1 text-xs text-primary-foreground">
                          {group.unreadCount}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </section>
            )}

            <section>
              <h3 className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                People
              </h3>
              {visibleFriends.length ? (
                visibleFriends.map((person) => {
                  const conversation = directByUser.get(person._id);
                  const unreadCount = conversation
                    ? conversation.unreadCount
                    : person.unreadCount || 0;
                  return (
                    <div
                      key={person._id}
                      className="rounded-xl hover:bg-muted/50"
                    >
                      <UserChat
                        id={person._id}
                        bio={person.bio || ""}
                        profilePhoto={person.profilePhoto || ""}
                        username={person.username || ""}
                        lastSeen={person.lastSeen || ""}
                        isUnreadMsg={unreadCount > 0}
                        unreadMsgCount={unreadCount}
                        navigateId={person._id}
                        isOnline={onlineUsers.includes(person._id)}
                        preview={
                          conversation
                            ? previewOf(conversation.lastMessage)
                            : "Start a conversation"
                        }
                        isActive={conversation?._id === conversationId}
                        onSelect={() => openPerson(person._id)}
                      />
                    </div>
                  );
                })
              ) : (
                <p className="p-4 text-center text-sm text-muted-foreground">
                  No people found.
                </p>
              )}
            </section>
          </div>
        </aside>
      </div>
    </>
  );
}

export default Chatbar;
