import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, CalendarDays, Camera, Image as ImageIcon, Images, LoaderCircle, MessageCircle, Search, Send, Sparkles, X } from "lucide-react";
import { toast } from "react-toastify";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Dialog, DialogContent, DialogTitle } from "../components/ui/dialog";
import { fetchMediaLibrary, sendImage } from "../services/messageServices.js";
import { fetchConversations } from "../services/conversationServices.js";
import { useUser } from "../context/UserContext.jsx";

const idOf = (value) => String(value?._id || value || "");
const labelFor = (conversation, userId) => {
  if (!conversation) return "Conversation";
  if (conversation.isGroup) return conversation.title || "Group chat";
  const peer = conversation.participants?.map((item) => item.user).find((person) => idOf(person) !== String(userId));
  return peer?.username || "Direct chat";
};
const dateLabel = (value) => new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));

export default function MediaLibrary() {
  const { user } = useUser();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [filters, setFilters] = useState({ type: "all", direction: "all", from: "", to: "" });
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [targetId, setTargetId] = useState("");
  const [caption, setCaption] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([fetchMediaLibrary(filters), fetchConversations()]).then(([media, chats]) => {
      if (!alive) return;
      if (!media.success) toast.error(media.message || "Could not load media.");
      else setItems(media.data || []);
      if (chats.success) setConversations(chats.conversations || []);
    }).catch(() => toast.error("Could not load your media library.")).finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [filters]);

  const visibleItems = useMemo(() => items.filter((item) => `${item.text || ""} ${item.sender?.username || ""} ${labelFor(item.conversation, user?._id)}`.toLowerCase().includes(search.toLowerCase())), [items, search, user?._id]);
  const startShare = (item) => { setSelected(item); setTargetId(conversations[0]?._id || ""); setCaption(item.text || ""); setShareOpen(true); };
  const shareMedia = async () => {
    if (!selected || !targetId) return toast.error("Choose a conversation first.");
    setSending(true);
    try {
      const response = await fetch(selected.image);
      const blob = await response.blob();
      const file = new File([blob], selected.isDrawing ? "drawing.jpg" : "shared-image.jpg", { type: blob.type || "image/jpeg" });
      const result = await sendImage({ conversationId: targetId, image: file, text: caption.trim() });
      if (!result.success) return toast.error(result.message || "Could not share this media.");
      toast.success("Media shared."); setShareOpen(false); setSelected(null); setCaption("");
    } catch { toast.error("Could not share this media."); }
    finally { setSending(false); }
  };
  const filterButton = (key, value, label) => <button key={`${key}-${value}`} onClick={() => setFilters((old) => ({ ...old, [key]: value }))} className={`rounded-full px-3.5 py-2 text-xs font-semibold transition ${filters[key] === value ? "bg-primary text-primary-foreground shadow-sm" : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"}`}>{label}</button>;

  return <div className="h-full overflow-y-auto bg-gradient-to-br from-background via-background to-primary/[0.035]">
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-7 lg:px-10 lg:py-9">
      <div className="mb-8 flex flex-wrap items-center gap-4">
        <Button variant="ghost" size="icon" className="rounded-full" onClick={() => navigate(-1)} aria-label="Go back"><ArrowLeft /></Button>
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary"><Images size={24} /></div>
        <div className="min-w-0 flex-1"><p className="mb-1 text-xs font-bold uppercase tracking-[.22em] text-primary">Your moments</p><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Media library</h1><p className="mt-1 text-sm text-muted-foreground">Every photo and drawing shared across your chats.</p></div>
        <div className="rounded-2xl border bg-card/80 px-4 py-3 text-center shadow-sm"><p className="text-xl font-bold">{items.length}</p><p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Memories</p></div>
      </div>

      <section className="mb-7 rounded-3xl border bg-card/85 p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex flex-wrap items-center gap-2"><span className="mr-1 text-xs font-bold uppercase tracking-widest text-muted-foreground">Show</span>{filterButton("type", "all", "Everything")}{filterButton("type", "images", "Photos")}{filterButton("type", "drawings", "Drawings")}<span className="mx-2 hidden h-5 w-px bg-border sm:block" />{filterButton("direction", "all", "Sent + received")}{filterButton("direction", "sent", "Sent by me")}{filterButton("direction", "received", "Received")}</div>
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1.5fr]">
          <label className="flex items-center gap-2 rounded-xl border bg-background px-3"><CalendarDays size={16} className="text-muted-foreground" /><span className="text-xs text-muted-foreground">From</span><input aria-label="From date" type="date" value={filters.from} onChange={(e) => setFilters((old) => ({ ...old, from: e.target.value }))} className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none" /></label>
          <label className="flex items-center gap-2 rounded-xl border bg-background px-3"><CalendarDays size={16} className="text-muted-foreground" /><span className="text-xs text-muted-foreground">To</span><input aria-label="To date" type="date" value={filters.to} onChange={(e) => setFilters((old) => ({ ...old, to: e.target.value }))} className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none" /></label>
          <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search captions, people, chats..." className="h-full min-h-10 rounded-xl pl-9" /></div>
        </div>
      </section>

      <div className="mb-4 flex items-center justify-between"><p className="text-sm text-muted-foreground">{visibleItems.length} {visibleItems.length === 1 ? "item" : "items"}</p><p className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex"><Sparkles size={14} className="text-primary" /> Shared with you, all together</p></div>
      {loading ? <div className="grid min-h-64 place-items-center"><LoaderCircle className="animate-spin text-primary" size={30} /></div> : visibleItems.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">{visibleItems.map((item) => <article key={item._id} className="group overflow-hidden rounded-2xl border bg-card shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
        <button className="relative block aspect-square w-full overflow-hidden bg-muted text-left" onClick={() => setSelected(item)} aria-label={`View ${item.isDrawing ? "drawing" : "photo"}`}><img src={item.image} alt={item.isDrawing ? "Shared drawing" : "Shared photo"} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" /><span className="absolute left-2.5 top-2.5 flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur">{item.isDrawing ? <><ImageIcon size={12} /> DRAWING</> : <><Camera size={12} /> PHOTO</>}</span><span className="absolute inset-0 grid place-items-center bg-black/0 text-white opacity-0 transition group-hover:bg-black/15 group-hover:opacity-100"><span className="rounded-full bg-black/50 px-3 py-1.5 text-xs font-semibold">View</span></span></button>
        <div className="p-3"><div className="mb-2 flex items-center justify-between gap-2"><p className="truncate text-xs font-semibold">{item.sender?._id === user?._id || idOf(item.sender) === String(user?._id) ? "You" : item.sender?.username || "Someone"}</p><span className="shrink-0 text-[10px] text-muted-foreground">{dateLabel(item.createdAt)}</span></div>{item.text && <p className="mb-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{item.text}</p>}<div className="flex items-center justify-between gap-2 border-t pt-2"><button className="flex min-w-0 items-center gap-1 text-[10px] text-muted-foreground hover:text-primary" onClick={() => navigate(`/chat/${item.conversation?._id}`)}><MessageCircle size={12} /><span className="truncate">{labelFor(item.conversation, user?._id)}</span></button><button onClick={() => startShare(item)} className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-primary hover:bg-primary/10" aria-label="Share media"><Send size={14} /></button></div></div>
      </article>)}</div> : <div className="grid min-h-72 place-items-center rounded-3xl border border-dashed bg-card/60 p-8 text-center"><div className="max-w-sm"><div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-3xl bg-primary/10 text-primary"><Images size={28} /></div><h2 className="text-lg font-semibold">No media found</h2><p className="mt-2 text-sm text-muted-foreground">Try another filter, or share a photo or drawing in a chat to see it here.</p></div></div>}
    </div>

    <Dialog open={Boolean(selected) && !shareOpen} onOpenChange={(open) => !open && setSelected(null)}><DialogContent className="max-h-[92vh] max-w-4xl overflow-hidden border-0 bg-black p-2 text-white sm:p-3"><DialogTitle className="sr-only">Media preview</DialogTitle>{selected && <div className="relative grid max-h-[86vh] place-items-center"><img src={selected.image} alt={selected.isDrawing ? "Drawing" : "Photo"} className="max-h-[82vh] max-w-full rounded-xl object-contain" />{selected.text && <p className="absolute bottom-3 left-3 right-3 rounded-xl bg-black/60 p-3 text-sm backdrop-blur">{selected.text}</p>}<Button onClick={() => startShare(selected)} className="absolute right-3 top-3 rounded-full"><Send size={16} /> Share</Button></div>}</DialogContent></Dialog>

    <Dialog open={shareOpen} onOpenChange={(open) => { setShareOpen(open); if (!open) setSelected(null); }}><DialogContent className="max-w-lg rounded-3xl p-0"><div className="border-b p-5 sm:p-6"><p className="mb-1 text-xs font-bold uppercase tracking-[.2em] text-primary">Pass it along</p><DialogTitle className="text-xl">Share this {selected?.isDrawing ? "drawing" : "photo"}</DialogTitle></div><div className="space-y-4 p-5 sm:p-6"><div className="flex gap-3 rounded-2xl bg-muted/60 p-3"><img src={selected?.image} alt="Selected media" className="h-20 w-20 rounded-xl object-cover" /><div className="min-w-0 self-center"><p className="text-sm font-semibold">{selected?.isDrawing ? "A drawing" : "A photo"}</p><p className="mt-1 text-xs text-muted-foreground">Choose a conversation and add a note.</p></div></div><label className="block text-sm font-medium">Send to<select value={targetId} onChange={(e) => setTargetId(e.target.value)} className="mt-1.5 h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring">{conversations.map((chat) => <option key={chat._id} value={chat._id}>{labelFor(chat, user?._id)}</option>)}</select></label><label className="block text-sm font-medium">Caption <span className="font-normal text-muted-foreground">(optional)</span><textarea value={caption} maxLength={2000} onChange={(e) => setCaption(e.target.value)} placeholder="Add a little context..." className="mt-1.5 min-h-24 w-full resize-y rounded-xl border bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-ring" /></label><Button className="h-11 w-full rounded-xl" onClick={shareMedia} disabled={sending || !targetId}>{sending ? <LoaderCircle className="animate-spin" /> : <Send size={16} />}{sending ? "Sharing..." : "Share to chat"}</Button></div></DialogContent></Dialog>
  </div>;
}
