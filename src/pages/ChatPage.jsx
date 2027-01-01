import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowDown,
  LoaderCircle,
  MoreHorizontal,
  Paperclip,
  Reply,
  Send,
  Star,
  Trash2,
  X,
  Users,
  RefreshCcw,
  RefreshCcwDot,
  Rotate3D,
  RotateCcw,
  RotateCw,
  PencilLine,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../components/ui/dialog";
import EmojiPicker from "emoji-picker-react";
import Message from "../components/Message.jsx";
import Canvas from "../components/Canvas/Canvas.jsx";
import Spinner from "../components/Loaders/Spinner.jsx";
import { toast } from "react-toastify";
import moment from "moment";
import { useUser } from "../context/UserContext.jsx";
import { useFriends } from "../context/FriendsContext.jsx";
import {
  deleteGroupConversation,
  fetchConversation,
} from "../services/conversationServices.js";
import {
  deleteMessage,
  editMessage,
  getMessages,
  markConversationRead,
  reactOnMessage,
  sendImage,
  sendMessage,
  toggleHighlightMsg,
} from "../services/messageServices.js";
import { getSocket, subscribe } from "../socket/socket.js";
import { Avatar, AvatarFallback, AvatarImage } from "../components/ui/avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "../components/ui/alert-dialog";
import TicTacToeMatch from "../components/TicTacToeMatch.jsx";

const QUICK_REACTIONS = ["❤️", "👍", "😂", "😮", "😢", "🙏"];
const MESSAGE_PAGE_SIZE = 20;
const idOf = (value) => String(value?._id || value);

function ChatPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { user } = useUser();
  const { friends } = useFriends();
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [sending, setSending] = useState(false);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [editing, setEditing] = useState(null);
  const [image, setImage] = useState(null);
  const [imageCaption, setImageCaption] = useState("");
  const [canvasOpen, setCanvasOpen] = useState(false);
  const [remoteTypingUsers, setRemoteTypingUsers] = useState([]);
  const [remoteDrawingUsers, setRemoteDrawingUsers] = useState([]);
  const [showHighlighted, setShowHighlighted] = useState(false);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [composerEmojiOpen, setComposerEmojiOpen] = useState(false);
  const [moreReactionMessageId, setMoreReactionMessageId] = useState(null);
  const messageListRef = useRef(null);
  const bottomRef = useRef(null);
  const fileInputRef = useRef(null);
  const olderCursorRef = useRef(null);
  const latestCursorRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const localTypingRef = useRef(false);
  const autoScrollRef = useRef(false);
  const scrollRestoreRef = useRef(null);
  const activeConversationRef = useRef(conversationId);
  const sendingRef = useRef(false);
  const refreshingRef = useRef(false);

  const participants = conversation?.participants || [];
  const peer = useMemo(
    () =>
      participants
        .map((item) => item.user)
        .find((person) => idOf(person) !== String(user?._id)),
    [participants, user?._id],
  );
  const peerPresence = friends.find((person) => person._id === idOf(peer));
  const conversationTitle = conversation?.isGroup
    ? conversation.title
    : peer?.username || "Chat";

  const normalizeMessage = useCallback(
    (message) => ({
      ...message,
      sender: idOf(message.sender),
      isHighlighted:
        (message.highlightedBy || []).some(
          (personId) => idOf(personId) === String(user?._id),
        ) ||
        Boolean(message.isHighlighted && !(message.highlightedBy || []).length),
    }),
    [user?._id],
  );

  const scrollToBottom = useCallback((behavior = "smooth") => {
    bottomRef.current?.scrollIntoView({ behavior, block: "end" });
    setShowScrollButton(false);
  }, []);

  const atBottom = useCallback(() => {
    const element = messageListRef.current;
    return (
      !element ||
      element.scrollHeight - element.scrollTop - element.clientHeight < 120
    );
  }, []);

  const loadInitial = useCallback(
    async (active) => {
      const [conversationResult, messagesResult] = await Promise.all([
        fetchConversation(conversationId),
        getMessages({
          conversationId,
          limit: MESSAGE_PAGE_SIZE,
          isOnlyHighlighted: showHighlighted,
        }),
      ]);
      if (!active()) return;
      if (!conversationResult.success) {
        setLoading(false);
        toast.error(
          conversationResult.message || "Could not open this conversation.",
        );
        return;
      }
      if (!messagesResult.success) {
        setLoading(false);
        toast.error(messagesResult.message || "Could not load messages.");
        return;
      }
      setConversation(conversationResult.conversation);
      const rows = (messagesResult.data || []).map(normalizeMessage);
      setMessages(rows);
      olderCursorRef.current = messagesResult.pagination?.nextCursor || null;
      latestCursorRef.current = messagesResult.pagination?.latestCursor || null;
      autoScrollRef.current = true;
      setLoading(false);
      await markConversationRead(conversationId);
    },
    [conversationId, normalizeMessage, showHighlighted],
  );

  useEffect(() => {
    let current = true;
    const previousConversationId = activeConversationRef.current;
    const conversationChanged = previousConversationId !== conversationId;
    activeConversationRef.current = conversationId;
    if (conversationChanged) {
      clearTimeout(typingTimeoutRef.current);
      if (localTypingRef.current)
        getSocket()?.emit("typing", {
          conversationId: previousConversationId,
          isTyping: false,
        });
      localTypingRef.current = false;
      setConversation(null);
      setMessages([]);
      setText("");
      setReplyTo(null);
      setEditing(null);
      setImage(null);
      setImageCaption("");
      setCanvasOpen(false);
      setComposerEmojiOpen(false);
      setMoreReactionMessageId(null);
      setSending(false);
      setLoadingOlder(false);
      setRemoteTypingUsers([]);
      setRemoteDrawingUsers([]);
      setShowHighlighted(false);
      olderCursorRef.current = null;
      latestCursorRef.current = null;
      scrollRestoreRef.current = null;
    }
    setLoading(true);
    setShowScrollButton(false);
    loadInitial(() => current);
    return () => {
      current = false;
    };
  }, [conversationId, loadInitial, showHighlighted]);

  useEffect(() => {
    const join = () =>
      getSocket()?.emit("join_conversation", { conversationId });
    const stopConnect = subscribe("connect", join);
    if (getSocket()?.connected) join();
    const matches = (payload) => payload?.conversationId === conversationId;
    const stopDisconnect = subscribe("disconnect", () => {
      setRemoteTypingUsers([]);
      setRemoteDrawingUsers([]);
    });

    const stopNew = subscribe("message:new", (payload) => {
      if (!matches(payload)) return;
      const next = normalizeMessage(payload.message);
      latestCursorRef.current = next.cursor || latestCursorRef.current;
      if (showHighlighted && !next.isHighlighted) return;
      const wasAtBottom = atBottom();
      setMessages((current) =>
        current.some((message) => message._id === next._id)
          ? current
          : [...current, next],
      );
      if (wasAtBottom) autoScrollRef.current = true;
      if (next.sender !== String(user?._id))
        markConversationRead(conversationId);
    });
    const stopUpdated = subscribe("message:updated", (payload) => {
      if (!matches(payload)) return;
      const next = normalizeMessage(payload.message);
      setMessages((current) =>
        showHighlighted && !next.isHighlighted
          ? current.filter((message) => message._id !== next._id)
          : current.map((message) =>
              message._id === next._id ? { ...message, ...next } : message,
            ),
      );
    });
    const stopDeleted = subscribe("message:deleted", (payload) => {
      if (!matches(payload)) return;
      const next = normalizeMessage(payload.message);
      setMessages((current) =>
        showHighlighted && !next.isHighlighted
          ? current.filter((message) => message._id !== next._id)
          : current.map((message) =>
              message._id === next._id
                ? {
                    ...message,
                    ...next,
                    text: null,
                    image: null,
                    isDeleted: true,
                  }
                : message,
            ),
      );
    });
    const stopTyping = subscribe("typing", (payload) => {
      if (!matches(payload) || payload.userId === String(user?._id)) return;
      setRemoteTypingUsers((current) =>
        payload.isTyping
          ? [...new Set([...current, payload.userId])]
          : current.filter((id) => id !== payload.userId),
      );
    });
    const stopDrawing = subscribe("drawing", (payload) => {
      if (!matches(payload) || payload.userId === String(user?._id)) return;
      setRemoteDrawingUsers((current) =>
        payload.drawing
          ? [...new Set([...current, payload.userId])]
          : current.filter((id) => id !== payload.userId),
      );
    });
    const stopRead = subscribe("messages:read", (payload) => {
      if (!matches(payload) || payload.userId === String(user?._id)) return;
      setMessages((current) =>
        current.map((message) => {
          if (message.sender !== String(user?._id)) return message;
          const readBy = [...(message.readBy || [])];
          if (!readBy.some((item) => idOf(item.user) === payload.userId))
            readBy.push({ user: payload.userId, readAt: payload.readAt });
          const recipients = participants
            .map((item) => idOf(item.user))
            .filter((id) => id !== String(user?._id));
          return {
            ...message,
            readBy,
            isSeen:
              recipients.length > 0 &&
              recipients.every((id) =>
                readBy.some((item) => idOf(item.user) === id),
              ),
          };
        }),
      );
    });
    const stopDelivered = subscribe("messages:delivered", (payload) => {
      if (!matches(payload)) return;
      const deliveredIds = new Set(payload.messageIds || []);
      const deliveredUsers =
        payload.userIds || [payload.userId].filter(Boolean);
      setMessages((current) =>
        current.map((message) => {
          if (!deliveredIds.has(message._id)) return message;
          const deliveredTo = [
            ...new Set([
              ...(message.deliveredTo || []).map(idOf),
              ...deliveredUsers,
            ]),
          ];
          const recipients = participants
            .map((item) => idOf(item.user))
            .filter((id) => id !== String(message.sender));
          return {
            ...message,
            deliveredTo,
            isDelivered:
              recipients.length > 0 &&
              recipients.every((id) => deliveredTo.includes(id)),
          };
        }),
      );
    });
    const stopConversationDeleted = subscribe(
      "conversation:deleted",
      (payload) => {
        if (payload?.conversationId === conversationId) navigate("/");
      },
    );

    return () => {
      getSocket()?.emit("leave_conversation", { conversationId });
      [
        stopConnect,
        stopDisconnect,
        stopNew,
        stopUpdated,
        stopDeleted,
        stopTyping,
        stopDrawing,
        stopRead,
        stopDelivered,
        stopConversationDeleted,
      ].forEach((stop) => stop?.());
    };
  }, [
    conversationId,
    normalizeMessage,
    atBottom,
    participants,
    showHighlighted,
    user?._id,
    navigate,
  ]);

  useEffect(() => {
    if (!messages.length) return;
    if (scrollRestoreRef.current && messageListRef.current) {
      const previous = scrollRestoreRef.current;
      scrollRestoreRef.current = null;
      requestAnimationFrame(() => {
        const element = messageListRef.current;
        if (element)
          element.scrollTop =
            previous.scrollTop + element.scrollHeight - previous.scrollHeight;
      });
      return;
    }
    if (autoScrollRef.current) {
      autoScrollRef.current = false;
      scrollToBottom("smooth");
    }
  }, [messages, scrollToBottom]);

  useEffect(() => () => clearTimeout(typingTimeoutRef.current), []);

  const loadOlder = async () => {
    if (!olderCursorRef.current || loadingOlder) return;
    const element = messageListRef.current;
    scrollRestoreRef.current = element
      ? { scrollHeight: element.scrollHeight, scrollTop: element.scrollTop }
      : null;
    setLoadingOlder(true);
    try {
      const response = await getMessages({
        conversationId,
        limit: MESSAGE_PAGE_SIZE,
        before: olderCursorRef.current,
        isOnlyHighlighted: showHighlighted,
      });
      if (activeConversationRef.current !== conversationId) return;
      if (!response.success) {
        scrollRestoreRef.current = null;
        toast.error(response.message || "Could not load older messages.");
        return;
      }
      const incoming = (response.data || []).map(normalizeMessage);
      if (!incoming.length) {
        scrollRestoreRef.current = null;
        olderCursorRef.current = null;
        return;
      }
      setMessages((current) => {
        const existing = new Set(current.map((message) => message._id));
        const unseen = incoming.filter((message) => !existing.has(message._id));
        return [...unseen, ...current];
      });
      // For a before-page the first returned row is the oldest visible item.
      // Use its cursor as a safe fallback if the API omitted nextCursor.
      olderCursorRef.current =
        response.pagination?.nextCursor ||
        (response.pagination?.hasMore ? incoming[0]?.cursor : null) ||
        null;
    } catch (error) {
      scrollRestoreRef.current = null;
      toast.error(error.message || "Could not load older messages.");
    } finally {
      setLoadingOlder(false);
    }
  };

  const refreshMessages = async () => {
    if (refreshingRef.current || document.visibilityState === "hidden") return;
    refreshingRef.current = true;
    try {
      let cursor = latestCursorRef.current;
      const hadCursor = Boolean(cursor);
      const wasAtBottom = atBottom();
      let incoming = [];
      let response;
      do {
        response = await getMessages({
          conversationId,
          limit: 100,
          after: cursor,
          isOnlyHighlighted: showHighlighted,
        });
        if (activeConversationRef.current !== conversationId) return;
        if (!response.success) {
          toast.error(response.message || "Could not refresh messages.");
          return;
        }
        incoming = incoming.concat((response.data || []).map(normalizeMessage));
        cursor = response.pagination?.nextCursor || cursor;
        if (
          !hadCursor ||
          !response.pagination?.hasMore ||
          !response.data?.length
        )
          break;
      } while (true);
      latestCursorRef.current = response.pagination?.latestCursor || cursor;
      if (incoming.length && wasAtBottom) autoScrollRef.current = true;
      setMessages((current) => {
        const map = new Map(current.map((message) => [message._id, message]));
        incoming.forEach((message) =>
          map.set(message._id, { ...map.get(message._id), ...message }),
        );
        return [...map.values()].sort(
          (a, b) =>
            new Date(a.createdAt) - new Date(b.createdAt) ||
            a._id.localeCompare(b._id),
        );
      });
    } finally {
      refreshingRef.current = false;
    }
  };

  useEffect(() => {
    const refreshWhenActive = () => {
      if (document.visibilityState === "visible") void refreshMessages();
    };
    const stopConnect = subscribe("connect", refreshWhenActive);
    document.addEventListener("visibilitychange", refreshWhenActive);
    window.addEventListener("focus", refreshWhenActive);
    window.addEventListener("online", refreshWhenActive);
    return () => {
      stopConnect?.();
      document.removeEventListener("visibilitychange", refreshWhenActive);
      window.removeEventListener("focus", refreshWhenActive);
      window.removeEventListener("online", refreshWhenActive);
    };
  }, [conversationId, showHighlighted]);

  const onTextChange = (value) => {
    setText(value);
    const socket = getSocket();
    if (!localTypingRef.current) {
      localTypingRef.current = true;
      socket?.emit("typing", { conversationId, isTyping: true });
    }
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      localTypingRef.current = false;
      socket?.emit("typing", { conversationId, isTyping: false });
    }, 900);
  };

  const handleSendMessage = async (event) => {
    event?.preventDefault?.();
    if (!text.trim() || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    let response;
    try {
      response = await sendMessage({
        text,
        conversationId,
        repliedOf: replyTo?._id,
      });
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
    if (activeConversationRef.current !== conversationId) return;
    if (!response.success)
      return toast.error(response.message || "Message could not be sent.");
    const next = normalizeMessage(response.data);
    latestCursorRef.current = next.cursor || latestCursorRef.current;
    setMessages((current) =>
      current.some((message) => message._id === next._id)
        ? current
        : [...current, next],
    );
    setText("");
    setReplyTo(null);
    autoScrollRef.current = true;
    localTypingRef.current = false;
    clearTimeout(typingTimeoutRef.current);
    getSocket()?.emit("typing", { conversationId, isTyping: false });
  };

  const handleSendImage = async () => {
    if (!image || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    let response;
    try {
      response = await sendImage({
        conversationId,
        image,
        text: imageCaption,
        repliedOf: replyTo?._id,
      });
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
    if (activeConversationRef.current !== conversationId) return;
    if (!response.success)
      return toast.error(response.message || "Image could not be sent.");
    const next = normalizeMessage(response.data);
    latestCursorRef.current = next.cursor || latestCursorRef.current;
    setMessages((current) =>
      current.some((message) => message._id === next._id)
        ? current
        : [...current, next],
    );
    setImage(null);
    setImageCaption("");
    setReplyTo(null);
    autoScrollRef.current = true;
  };

  const handleEdit = async () => {
    if (!editing) return;
    const response = await editMessage({
      messageId: editing._id,
      text: editing.text,
    });
    if (activeConversationRef.current !== conversationId) return;
    if (!response.success)
      return toast.error(response.message || "Message could not be edited.");
    const next = normalizeMessage(response.data);
    setMessages((current) =>
      showHighlighted && !next.isHighlighted
        ? current.filter((message) => message._id !== next._id)
        : current.map((message) =>
            message._id === next._id ? { ...message, ...next } : message,
          ),
    );
    setEditing(null);
    toast.success("Message edited.");
  };

  const handleDelete = async (messageId) => {
    const response = await deleteMessage({ messageId });
    if (activeConversationRef.current !== conversationId) return;
    if (!response.success)
      return toast.error(response.message || "Message could not be deleted.");
    const next = normalizeMessage(response.data);
    setMessages((current) =>
      showHighlighted && !next.isHighlighted
        ? current.filter((message) => message._id !== next._id)
        : current.map((message) =>
            message._id === next._id ? { ...message, ...next } : message,
          ),
    );
    toast.success("Message deleted.");
  };

  const handleReaction = async (messageId, emoji) => {
    const response = await reactOnMessage({ messageId, reaction: emoji });
    if (activeConversationRef.current !== conversationId) return;
    if (!response.success)
      return toast.error(response.message || "Reaction could not be saved.");
    const next = normalizeMessage(response.data);
    setMessages((current) =>
      current.map((message) =>
        message._id === next._id ? { ...message, ...next } : message,
      ),
    );
  };

  const handleHighlight = async (messageId) => {
    const response = await toggleHighlightMsg({ messageId });
    if (activeConversationRef.current !== conversationId) return;
    if (!response.success)
      return toast.error(response.message || "Highlight could not be saved.");
    const next = normalizeMessage(response.data);
    setMessages((current) =>
      showHighlighted && !next.isHighlighted
        ? current.filter((message) => message._id !== next._id)
        : current.map((message) =>
            message._id === next._id ? { ...message, ...next } : message,
          ),
    );
    toast.success(
      next.isHighlighted ? "Saved to highlights." : "Removed from highlights.",
    );
  };

  const handleDeleteGroup = async () => {
    const response = await deleteGroupConversation(conversationId);
    if (!response.success)
      return toast.error(response.message || "Could not delete the group.");
    toast.success("Group deleted.");
    navigate("/");
  };

  const handleFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/") || file.type === "image/svg+xml")
      return toast.error("Choose a JPEG, PNG, WebP, or GIF image.");
    if (file.size > 10 * 1024 * 1024)
      return toast.error("Images must be 10 MB or smaller.");
    setImage(file);
  };

  const handleScroll = () => {
    const element = messageListRef.current;
    if (!element) return;
    setShowScrollButton(
      element.scrollHeight - element.scrollTop - element.clientHeight > 240,
    );
  };

  const imageUrl = useMemo(
    () => (image ? URL.createObjectURL(image) : null),
    [image],
  );
  useEffect(
    () => () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    },
    [imageUrl],
  );
  const isCurrentUser = (message) =>
    String(message.sender) === String(user?._id);
  const replyTextFor = (message) => {
    const original = messages.find(
      (item) => item._id === idOf(message.repliedOf),
    );
    return (
      original?.text ||
      (original?.image ? (original.isDrawing ? "Drawing" : "Photo") : null)
    );
  };
  const namesFor = (ids) =>
    ids.map(
      (id) =>
        participants.find((participant) => idOf(participant.user) === id)?.user
          ?.username || "Someone",
    );
  const typingNames = namesFor(remoteTypingUsers);
  const drawingNames = namesFor(remoteDrawingUsers);

  return (
    <div className="flex h-full min-h-0 flex-col bg-gradient-to-br from-background via-background to-muted/40">
      <header className="z-10 flex min-h-16 items-center gap-3 border-b bg-background/85 px-3 py-2 shadow-sm backdrop-blur sm:px-4">
        <Avatar className="h-11 w-11 shrink-0 ring-2 ring-background shadow-sm">
          <AvatarImage
            src={conversation?.isGroup ? undefined : peer?.profilePhoto}
          />
          <AvatarFallback>
            {conversation?.isGroup ? (
              <Users size={18} />
            ) : (
              conversationTitle?.[0]?.toUpperCase() || "?"
            )}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-semibold">{conversationTitle}</h1>
          <p className="truncate text-xs text-muted-foreground">
            {conversation?.isGroup
              ? `${participants.length} members`
              : peerPresence?.isOnline
                ? "Online"
                : peer?.lastSeen
                  ? `Last seen ${moment(peer.lastSeen).fromNow()}`
                  : ""}
          </p>
        </div>
        {user?.role === "admin" && conversation?.isGroup && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive"
                aria-label="Delete group"
                title="Delete group"
              >
                <Trash2 size={18} />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this group?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently deletes the group and its messages for every
                  member.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDeleteGroup}>
                  Delete group
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
        <Button
          variant={showHighlighted ? "default" : "ghost"}
          size="icon"
          onClick={() => setShowHighlighted((value) => !value)}
          aria-label={
            showHighlighted ? "Show all messages" : "Show highlighted messages"
          }
          title={showHighlighted ? "Show all messages" : "Highlights"}
        >
          <Star size={18} />
        </Button>
        {!conversation?.isGroup && peer && (
          <TicTacToeMatch
            conversationId={conversationId}
            peer={peer}
            user={user}
          />
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={refreshMessages}
          aria-label="Refresh messages"
          title="Refresh messages"
        >
          <RotateCw size={18} />
        </Button>
      </header>

      <div
        ref={messageListRef}
        onScroll={handleScroll}
        className="relative flex-1 min-h-0 overflow-y-auto bg-gradient-to-b from-muted/30 via-background to-muted/20 px-4 py-6 scroll-smooth sm:px-6"
      >
        <div className="mx-auto flex max-w-5xl flex-col gap-4">
          {olderCursorRef.current && (
            <div className="flex justify-center pb-2">
              <Button
                variant="outline"
                size="sm"
                onClick={loadOlder}
                disabled={loadingOlder}
              >
                {loadingOlder ? <Spinner /> : "Load older messages"}
              </Button>
            </div>
          )}
          {loading ? (
            <div className="grid flex-1 place-items-center py-20 text-muted-foreground">
              Loading conversation…
            </div>
          ) : messages.length === 0 ? (
            <div className="grid min-h-64 place-items-center text-center text-sm text-muted-foreground">
              {showHighlighted
                ? "No highlighted messages yet."
                : "No messages yet. Say hello!"}
            </div>
          ) : (
            messages.map((message) => {
              const mine = isCurrentUser(message);
              if (message.isDeleted)
                return (
                  <div
                    key={message._id}
                    className={`flex w-full ${mine ? "justify-end" : "justify-start"}`}
                  >
                    <Message message={message} isSender={mine} />
                  </div>
                );
              return (
                <div
                  key={message._id}
                  className={`flex w-full items-end gap-2 ${mine ? "justify-end" : "justify-start"}`}
                >
                  {conversation?.isGroup && !mine && (
                    <Avatar className="mb-5 h-8 w-8 shrink-0 ring-2 ring-background">
                      <AvatarImage
                        src={
                          participants.find(
                            (participant) =>
                              idOf(participant.user) === idOf(message.sender),
                          )?.user?.profilePhoto
                        }
                      />
                      <AvatarFallback className="bg-primary/10 text-[10px] font-semibold text-primary">
                        {participants
                          .find(
                            (participant) =>
                              idOf(participant.user) === idOf(message.sender),
                          )
                          ?.user?.username?.slice(0, 2)
                          ?.toUpperCase() || "?"}
                      </AvatarFallback>
                    </Avatar>
                  )}
                  <Popover>
                    <PopoverTrigger asChild>
                      <div className="max-w-full">
                        <Message
                          message={message}
                          isSender={mine}
                          repliedOfText={replyTextFor(message)}
                          originalMessage={messages.find(
                            (item) => item._id === idOf(message.repliedOf),
                          )}
                          originalSenderName={(() => {
                            const original = messages.find(
                              (item) => item._id === idOf(message.repliedOf),
                            );
                            return original
                              ? isCurrentUser(original)
                                ? "You"
                                : participants.find(
                                    (participant) =>
                                      idOf(participant.user) ===
                                      idOf(original.sender),
                                  )?.user?.username || "Someone"
                              : "Message";
                          })()}
                        />
                      </div>
                    </PopoverTrigger>
                    <PopoverContent
                      align={mine ? "end" : "start"}
                      className="w-64 p-3"
                    >
                      <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
                        <span>
                          {message.createdAt
                            ? new Date(message.createdAt).toLocaleString()
                            : ""}
                        </span>
                        <MoreHorizontal size={15} />
                      </div>
                      <div className="mb-2 flex justify-between gap-1">
                        {QUICK_REACTIONS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => handleReaction(message._id, emoji)}
                            className="rounded-md p-1.5 text-lg hover:bg-muted"
                            aria-label={`React ${emoji}`}
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setReplyTo(message)}
                        >
                          <Reply size={15} className="mr-1" />
                          Reply
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleHighlight(message._id)}
                        >
                          <Star size={15} className="mr-1" />
                          {message.isHighlighted ? "Unsave" : "Highlight"}
                        </Button>
                        {mine && !message.image && (
                          <Dialog
                            open={editing?._id === message._id}
                            onOpenChange={(open) => !open && setEditing(null)}
                          >
                            <DialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  setEditing({
                                    _id: message._id,
                                    text: message.text || "",
                                  })
                                }
                              >
                                Edit
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Edit message</DialogTitle>
                              </DialogHeader>
                              <Textarea
                                autoFocus
                                value={editing?.text ?? message.text ?? ""}
                                onChange={(event) =>
                                  setEditing({
                                    _id: message._id,
                                    text: event.target.value,
                                  })
                                }
                                maxLength={10000}
                              />
                              <Button
                                onClick={handleEdit}
                                disabled={!editing?.text.trim()}
                              >
                                Save changes
                              </Button>
                            </DialogContent>
                          </Dialog>
                        )}
                        {mine && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(message._id)}
                          >
                            <Trash2 size={15} className="mr-1" />
                            Delete
                          </Button>
                        )}
                      </div>
                      <Dialog
                        open={moreReactionMessageId === message._id}
                        onOpenChange={(open) =>
                          setMoreReactionMessageId(open ? message._id : null)
                        }
                      >
                        <DialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="mt-1 w-full"
                          >
                            More reactions
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="w-fit max-w-[95vw] p-0">
                          <EmojiPicker
                            onEmojiClick={(item) => {
                              handleReaction(message._id, item.emoji);
                              setMoreReactionMessageId(null);
                            }}
                            previewConfig={{ showPreview: false }}
                            theme="auto"
                          />
                        </DialogContent>
                      </Dialog>
                    </PopoverContent>
                  </Popover>
                </div>
              );
            })
          )}
          {drawingNames.length > 0 && (
            <div className="chat-presence chat-presence-drawing">
              <PencilLine size={14} aria-hidden="true" />
              {drawingNames.join(", ")}{" "}
              {drawingNames.length === 1 ? "is" : "are"} drawing…
            </div>
          )}
          {typingNames.length > 0 && (
            <div className="chat-presence" role="status" aria-live="polite">
              <span className="typing-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span>
                {conversation?.isGroup
                  ? `${typingNames.join(", ")} ${typingNames.length === 1 ? "is" : "are"} typing…`
                  : "Typing…"}
              </span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
        {showScrollButton && (
          <Button
            variant="secondary"
            size="icon"
            className="sticky bottom-3 float-right rounded-full shadow"
            onClick={() => scrollToBottom()}
            aria-label="Scroll to latest message"
          >
            <ArrowDown size={18} />
          </Button>
        )}
      </div>

      <div className="shrink-0 border-t bg-background/90 p-3 backdrop-blur sm:p-4">
        {replyTo && (
          <div className="mx-auto mb-2 flex max-w-5xl items-center justify-between rounded-xl border-l-2 border-primary bg-muted/60 px-3 py-2 text-sm">
            <div className="min-w-0">
              <span className="block text-xs font-medium text-primary">
                Replying to{" "}
                {String(replyTo.sender) === String(user?._id)
                  ? "yourself"
                  : "message"}
              </span>
              <span className="block truncate">
                {replyTo.text || (replyTo.image ? "Photo" : "Message")}
              </span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setReplyTo(null)}
              aria-label="Cancel reply"
            >
              <X size={16} />
            </Button>
          </div>
        )}
        {image ? (
          <div className="mx-auto flex max-w-5xl flex-col gap-2">
            <div className="flex items-start gap-3">
              <img
                src={imageUrl}
                alt="Image to send"
                className="max-h-40 max-w-48 rounded-xl object-contain"
              />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setImage(null);
                  setImageCaption("");
                }}
                aria-label="Remove image"
              >
                <X size={18} />
              </Button>
            </div>
            <div className="flex gap-2">
              <Textarea
                value={imageCaption}
                onChange={(event) => setImageCaption(event.target.value)}
                placeholder="Add a caption…"
                maxLength={2000}
                className="min-h-11 max-h-28 resize-y"
              />
              <Button onClick={handleSendImage} disabled={sending}>
                {sending ? <Spinner /> : <Send size={18} />}
              </Button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSendMessage}
            className="mx-auto flex max-w-5xl items-end gap-2 rounded-2xl border bg-card/80 p-2 shadow-lg shadow-black/5"
          >
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setCanvasOpen(true)}
              aria-label="Draw a picture"
              title="Draw"
            >
              <span className="text-lg">✎</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach an image"
              title="Attach image"
            >
              <Paperclip size={19} />
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={handleFile}
            />
            <Popover
              open={composerEmojiOpen}
              onOpenChange={setComposerEmojiOpen}
            >
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="hidden md:inline-flex"
                  aria-label="Add emoji"
                >
                  😊
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-fit p-0">
                <EmojiPicker
                  onEmojiClick={(item) => onTextChange(text + item.emoji)}
                  previewConfig={{ showPreview: false }}
                  theme="auto"
                />
              </PopoverContent>
            </Popover>
            <Textarea
              value={text}
              onChange={(event) => onTextChange(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  handleSendMessage();
                }
              }}
              placeholder="Write a message…"
              maxLength={10000}
              className="min-h-11 max-h-36 resize-y rounded-xl border-0 bg-transparent shadow-none focus-visible:ring-0"
            />
            <Button
              type="submit"
              size="icon"
              disabled={!text.trim() || sending}
              aria-label="Send message"
              className="h-11 w-11 shrink-0 rounded-full"
            >
              {sending ? <Spinner /> : <Send size={18} />}
            </Button>
          </form>
        )}
      </div>

      {canvasOpen && (
        <Canvas
          showCanvas={setCanvasOpen}
          setMessage={(updater) => {
            if (activeConversationRef.current === conversationId)
              setMessages(updater);
          }}
          replyTo={replyTo?._id}
        />
      )}
    </div>
  );
}

export default ChatPage;
