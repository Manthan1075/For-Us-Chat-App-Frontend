import { useState } from "react";
import { Check, CheckCheck, CornerUpLeft, Image as ImageIcon } from "lucide-react";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";
import ImagePreview from "./ImagePreview";

const urlPattern = /(https?:\/\/[^\s]+|www\.[^\s]+)/gi;

function renderText(text) {
  if (!text) return null;
  return String(text)
    .split(urlPattern)
    .map((part, index) => {
      if (!/^(https?:\/\/|www\.)/i.test(part))
        return <span key={index}>{part}</span>;
      const href = /^https?:\/\//i.test(part) ? part : `https://${part}`;
      return (
        <a
          key={index}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 break-all"
        >
          {part}
        </a>
      );
    });
}

function Message({ message, isSender, repliedOfText, originalMessage, originalSenderName }) {
  const [replyOpen, setReplyOpen] = useState(false);
  const {
    text,
    createdAt,
    isSeen,
    isDelivered,
    isDeleted,
    image,
    repliedOf,
    edits,
    isHighlighted,
  } = message;
  const reactions = message.reactions?.length
    ? message.reactions
    : message.reaction
      ? [{ emoji: message.reaction, user: "legacy" }]
      : [];
  const groupedReactions = reactions.reduce((groups, item) => {
    groups[item.emoji] = (groups[item.emoji] || 0) + 1;
    return groups;
  }, {});
  const formattedTime = createdAt
    ? new Date(createdAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  if (isDeleted) {
    return (
      <div
        className={`my-1 flex w-full ${isSender ? "justify-end" : "justify-start"}`}
      >
        <span className="rounded-full bg-muted px-3 py-1.5 text-xs italic text-muted-foreground">
          This message was deleted
        </span>
      </div>
    );
  }

  return (
    <div className="inline-flex w-fit min-w-[9rem] max-w-[92%] flex-col sm:max-w-[84%]">
      <div
        className={`relative rounded-3xl px-5 py-3.5 shadow-md ring-1 ring-black/[0.04] dark:ring-white/[0.06] ${isSender ? "rounded-br-md bg-gradient-to-br from-violet-600 via-violet-700 to-violet-800 text-white" : "rounded-bl-md bg-white text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100"} ${isHighlighted ? "ring-2 ring-amber-400" : ""}`}
      >
        {repliedOf && (
          <button type="button" onClick={() => setReplyOpen(true)} className={`mb-2 block w-full rounded-xl border-l-2 px-2 py-1.5 text-left text-xs opacity-85 transition hover:bg-black/5 ${isSender ? "border-white/70" : "border-primary"}`} aria-label="Open replied message">
            <div className="mb-1 flex items-center gap-1 font-semibold">
              <CornerUpLeft size={12} /> Replying to
            </div>
            <p className="max-w-[min(70vw,420px)] truncate">{repliedOfText || "Photo"}</p>
          </button>
        )}

        {repliedOf && (          <Dialog open={replyOpen} onOpenChange={setReplyOpen}>
            <DialogContent className="max-h-[88vh] max-w-xl overflow-y-auto rounded-3xl">
              <div className="mb-2 flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-primary/10 text-sm font-bold text-primary">{originalSenderName?.slice(0, 1)?.toUpperCase() || "?"}</span><div><p className="text-xs text-muted-foreground">Replied message</p><p className="font-semibold">{originalSenderName || "Message"}</p></div></div>
              {originalMessage?.image && <img src={originalMessage.image} alt={originalMessage.isDrawing ? "Replied drawing" : "Replied image"} className="max-h-[55vh] w-full rounded-2xl bg-muted object-contain" />}
              {originalMessage?.text ? <p className="whitespace-pre-wrap break-words rounded-2xl bg-muted/60 p-4 text-sm leading-relaxed">{originalMessage.text}</p> : !originalMessage?.image ? <p className="text-sm text-muted-foreground">Original message is no longer available.</p> : <p className="flex items-center gap-2 text-xs text-muted-foreground"><ImageIcon size={14} />{originalMessage.isDrawing ? "Drawing" : "Photo"}</p>}
              {originalMessage?.createdAt && <p className="text-right text-xs text-muted-foreground">{new Date(originalMessage.createdAt).toLocaleString()}</p>}
            </DialogContent>
          </Dialog>
        )}

        {image && (
          <Dialog>
            <DialogTrigger asChild>
              <button
                type="button"
                className="mb-2 block max-w-full cursor-zoom-in"
                aria-label="Open image"
              >
                <img
                  src={image}
                  alt={message.isDrawing ? "Drawing" : "Shared image"}
                  loading="lazy"
                  className="max-h-72 max-w-full rounded-xl object-contain"
                />
              </button>
            </DialogTrigger>
            <DialogContent className="max-h-[90dvh] max-w-[95vw] p-2">
              <ImagePreview imageUrl={image} />
            </DialogContent>
          </Dialog>
        )}

        {text && (
          <p className="whitespace-pre-wrap break-normal text-[15px] leading-6 sm:text-base">
            {renderText(text)}
          </p>
        )}

        {Object.entries(groupedReactions).length > 0 && (
          <div
            className={`absolute -bottom-2 ${isSender ? "right-3" : "left-3"} flex gap-1 rounded-full border bg-background px-1.5 py-0.5 text-sm shadow`}
          >
            {Object.entries(groupedReactions).map(([emoji, count]) => (
              <span key={emoji}>
                {emoji}
                {count > 1 && (
                  <small className="ml-0.5 text-[10px] text-muted-foreground">
                    {count}
                  </small>
                )}
              </span>
            ))}
          </div>
        )}
      </div>

      <div
        className={`flex w-full items-center gap-2 px-2 pt-1.5 text-[11px] leading-none text-muted-foreground ${isSender ? "justify-between" : "justify-start"}`}
      >
        {isSender && (
          <span className="flex shrink-0 items-center gap-1">
            {isSeen ? (
              <>
                <CheckCheck size={13} />
                <span>Seen</span>
              </>
            ) : isDelivered ? (
              <>
                <CheckCheck size={13} />
                <span>Delivered</span>
              </>
            ) : (
              <>
                <Check size={13} />
                <span>Sent</span>
              </>
            )}
          </span>
        )}
        <span
          className={`flex items-center gap-1.5 tabular-nums ${isSender ? "ml-auto" : ""}`}
        >
          {edits?.length > 0 && (
            <span className="text-[10px] italic">edited</span>
          )}
          <span>{formattedTime}</span>
        </span>
      </div>
    </div>
  );
}

export default Message;
